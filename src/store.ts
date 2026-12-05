import { createContext, useContext } from 'react';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { useStore as useZustandStore } from 'zustand';
import {
  Tool, METER, WORLD, TOOLBAR_W, PANEL_W, MOBILE_BAR_H, MOBILE_BREAKPOINT, DATA_VERSION,
} from './constants';
import { floorBounds } from './helpers';
import type { FurnitureItem, FloorState, CatalogItem, PlannerData } from './types';

function emptyFloor(): FloorState {
  return { nodes: [], walls: [], furniture: [] };
}

function cloneFloor(f: FloorState): FloorState {
  return JSON.parse(JSON.stringify(f));
}

export interface PlannerState {
  tool: Tool;
  snapSize: number; // 0 = off, otherwise world units (e.g. 10 = 10cm)
  labelsVisible: boolean;
  floors: FloorState[];
  fi: number;
  selectedId: number | null;
  wallStartId: number | null;
  nextId: number;
  stageX: number;
  stageY: number;
  stageScale: number;

  undoStack: FloorState[];
  redoStack: FloorState[];
  clipboard: FurnitureItem | null;
  fileCreatedAt: string | null;

  /** Size of the planner's container, px. */
  viewW: number;
  viewH: number;
  showToolbar: boolean;
  showPanel: boolean;
  printing: boolean;

  setTool(t: Tool): void;
  setSnapSize(s: number): void;
  toggleLabels(): void;
  select(id: number | null): void;
  setWallStart(id: number | null): void;
  setStageTransform(x: number, y: number, scale: number): void;
  setViewport(w: number, h: number): void;
  isMobile(): boolean;
  /** Screen area not covered by the toolbar / panel, px. */
  insets(): { left: number; right: number; bottom: number };
  /** World point at the center of the visible area. */
  viewCenter(): { x: number; y: number };
  centerView(): void;
  zoomToFit(): void;

  addNode(x: number, y: number): number;
  addWall(a: number, b: number): void;
  deleteWall(id: number): void;
  deleteNode(id: number): void;
  moveNode(id: number, x: number, y: number): void;
  toggleExterior(id: number): void;
  splitWall(wallId: number, x: number, y: number): number | null;

  addFurniture(item: CatalogItem, cx: number, cy: number): number;
  deleteFurniture(id: number): void;
  updateFurniture(id: number, changes: Partial<FurnitureItem>): void;

  changeFloor(by: number): void;
  setFloor(index: number): void;
  removeFloor(): boolean;

  undo(): void;
  redo(): void;
  copySelected(): void;
  pasteClipboard(): void;
  cutSelected(): void;

  getData(): PlannerData;
  /** Throws if the data is not a valid plan. */
  load(data: string | PlannerData): PlannerData;
  clear(): void;
}

function parseData(input: string | PlannerData): PlannerData {
  const data = typeof input === 'string' ? JSON.parse(input) : input;
  if (!data || !Array.isArray(data.floors) || data.floors.length === 0)
    throw new Error('Invalid plan: "floors" must be a non-empty array');
  for (const f of data.floors)
    if (!Array.isArray(f?.nodes) || !Array.isArray(f?.walls) || !Array.isArray(f?.furniture))
      throw new Error('Invalid plan: each floor needs nodes, walls and furniture arrays');
  let maxId = 0;
  for (const f of data.floors as FloorState[])
    for (const o of [...f.nodes, ...f.walls, ...f.furniture]) maxId = Math.max(maxId, o.id);
  const nextId = Math.max(Number(data.nextId) || 0, maxId + 1);
  return { ...data, floors: JSON.parse(JSON.stringify(data.floors)), nextId };
}

export type PlannerStore = StoreApi<PlannerState>;

export function createPlannerStore(): PlannerStore {
  return createStore<PlannerState>((set, get) => {
  function upFloor(fn: (f: FloorState) => FloorState) {
    const { fi, floors, undoStack } = get();
    const current = floors[fi];
    const newUndo = [...undoStack, cloneFloor(current)].slice(-50);
    set({
      floors: floors.map((f, i) => i === fi ? fn(f) : f),
      undoStack: newUndo,
      redoStack: [],
    });
  }
  function newId() {
    const id = get().nextId;
    set(s => ({ nextId: s.nextId + 1 }));
    return id;
  }

  return {
    tool: Tool.Select,
    snapSize: 10, // 10 world units = 10cm default
    labelsVisible: true,
    floors: [emptyFloor()],
    fi: 0,
    selectedId: null,
    wallStartId: null,
    nextId: 1,
    stageX: 0,
    stageY: 0,
    stageScale: 1,
    undoStack: [],
    redoStack: [],
    clipboard: null,
    fileCreatedAt: null,
    viewW: 0,
    viewH: 0,
    showToolbar: true,
    showPanel: true,
    printing: false,

    setTool: (tool) => set({ tool, wallStartId: null, selectedId: null }),
    setSnapSize: (snapSize) => set({ snapSize }),
    toggleLabels: () => set(s => ({ labelsVisible: !s.labelsVisible })),
    select: (id) => set({ selectedId: id }),
    setWallStart: (id) => set({ wallStartId: id }),
    setStageTransform: (x, y, scale) => set({ stageX: x, stageY: y, stageScale: scale }),
    setViewport: (viewW, viewH) => set({ viewW, viewH }),
    isMobile: () => get().viewW < MOBILE_BREAKPOINT,

    insets() {
      const { showToolbar, showPanel } = get();
      if (get().isMobile()) return { left: 0, right: 0, bottom: showToolbar ? MOBILE_BAR_H : 0 };
      return { left: showToolbar ? TOOLBAR_W : 0, right: showPanel ? PANEL_W : 0, bottom: 0 };
    },

    viewCenter() {
      const { stageX, stageY, stageScale, viewW, viewH } = get();
      const ins = get().insets();
      return {
        x: (-stageX + ins.left + (viewW - ins.left - ins.right) / 2) / stageScale,
        y: (-stageY + (viewH - ins.bottom) / 2) / stageScale,
      };
    },

    centerView() {
      const { viewW, viewH } = get();
      const ins = get().insets();
      set({
        stageX: ins.left + (viewW - ins.left - ins.right) / 2 - WORLD / 2,
        stageY: (viewH - ins.bottom) / 2 - WORLD / 2,
        stageScale: 1,
      });
    },

    zoomToFit() {
      const { floors, fi, viewW, viewH } = get();
      const b = floorBounds(floors[fi]);
      if (!b) { get().centerView(); return; }
      const ins = get().insets();
      const pad = 40;
      const availW = Math.max(50, viewW - ins.left - ins.right - pad * 2);
      const availH = Math.max(50, viewH - ins.bottom - pad * 2);
      const scale = Math.max(0.1, Math.min(4, availW / (b.maxX - b.minX || 1), availH / (b.maxY - b.minY || 1)));
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      set({
        stageScale: scale,
        stageX: ins.left + (viewW - ins.left - ins.right) / 2 - cx * scale,
        stageY: (viewH - ins.bottom) / 2 - cy * scale,
      });
    },

    addNode(x, y) {
      const id = newId();
      upFloor(f => ({ ...f, nodes: [...f.nodes, { id, x, y }] }));
      return id;
    },

    addWall(a, b) {
      if (a === b) return;
      const f = get().floors[get().fi];
      if (f.walls.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return;
      const id = newId();
      upFloor(f => ({ ...f, walls: [...f.walls, { id, a, b, exterior: false }] }));
    },

    deleteWall(id) {
      const { fi, floors } = get();
      const wall = floors[fi].walls.find(w => w.id === id);
      if (!wall) return;
      upFloor(f => ({ ...f, walls: f.walls.filter(w => w.id !== id) }));
      const remaining = get().floors[get().fi].walls;
      const connected = new Set(remaining.flatMap(w => [w.a, w.b]));
      const orphans = [wall.a, wall.b].filter(nid => !connected.has(nid));
      if (orphans.length > 0)
        upFloor(f => ({ ...f, nodes: f.nodes.filter(n => !orphans.includes(n.id)) }));
    },

    deleteNode(nodeId) {
      if (get().wallStartId === nodeId) set({ wallStartId: null });
      upFloor(f => ({
        ...f,
        walls: f.walls.filter(w => w.a !== nodeId && w.b !== nodeId),
        nodes: f.nodes.filter(n => n.id !== nodeId),
      }));
    },

    moveNode(id, x, y) {
      upFloor(f => ({ ...f, nodes: f.nodes.map(n => n.id === id ? { ...n, x, y } : n) }));
    },

    toggleExterior(id) {
      upFloor(f => ({ ...f, walls: f.walls.map(w => w.id === id ? { ...w, exterior: !w.exterior } : w) }));
    },

    splitWall(wallId, x, y) {
      const f = get().floors[get().fi];
      const wall = f.walls.find(w => w.id === wallId);
      if (!wall) return null;
      const a = f.nodes.find(n => n.id === wall.a)!;
      const b = f.nodes.find(n => n.id === wall.b)!;
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));
      const nx = a.x + t * dx;
      const ny = a.y + t * dy;
      const aId = wall.a, bId = wall.b, ext = wall.exterior;
      get().deleteWall(wallId);
      const mid = get().addNode(Math.round(nx), Math.round(ny));
      get().addWall(aId, mid);
      get().addWall(mid, bId);
      const { fi, floors } = get();
      const newWalls = floors[fi].walls.map(w =>
        (w.a === aId && w.b === mid) || (w.a === mid && w.b === bId)
          ? { ...w, exterior: ext }
          : w
      );
      set({ floors: floors.map((f, i) => i === fi ? { ...f, walls: newWalls } : f) });
      return mid;
    },

    addFurniture(item, cx, cy) {
      const id = newId();
      upFloor(f => ({
        ...f,
        furniture: [...f.furniture, {
          id,
          path: item.imagePath,
          x: cx - (item.width * METER) / 2,
          y: cy - (item.height * METER) / 2,
          w: item.width * METER,
          h: item.height * METER,
          rot: 0,
          zi: item.zIndex ?? 100,
        }],
      }));
      set({ selectedId: id, tool: Tool.Select });
      return id;
    },

    deleteFurniture(id) {
      upFloor(f => ({ ...f, furniture: f.furniture.filter(fi => fi.id !== id) }));
    },

    updateFurniture(id, changes) {
      upFloor(f => ({ ...f, furniture: f.furniture.map(fi => fi.id === id ? { ...fi, ...changes } : fi) }));
    },

    changeFloor(by) {
      const { fi, floors } = get();
      const newFi = fi + by;
      if (newFi < 0) return;
      const newFloors = newFi >= floors.length ? [...floors, emptyFloor()] : floors;
      set({ fi: newFi, floors: newFloors, selectedId: null, wallStartId: null, undoStack: [], redoStack: [] });
    },

    setFloor(index) {
      const { fi, floors } = get();
      const i = Math.max(0, Math.min(floors.length, Math.floor(index)));
      if (i !== fi) get().changeFloor(i - fi);
    },

    removeFloor() {
      const { fi, floors } = get();
      if (floors.length <= 1) return false;
      const newFi = Math.max(0, fi - 1);
      set({ fi: newFi, floors: floors.filter((_, i) => i !== fi), selectedId: null, wallStartId: null, undoStack: [], redoStack: [] });
      return true;
    },

    undo() {
      const { fi, floors, undoStack, redoStack } = get();
      if (undoStack.length === 0) return;
      const current = floors[fi];
      const prev = undoStack[undoStack.length - 1];
      set({
        floors: floors.map((f, i) => i === fi ? prev : f),
        undoStack: undoStack.slice(0, -1),
        redoStack: [...redoStack, cloneFloor(current)],
        selectedId: null,
      });
    },

    redo() {
      const { fi, floors, undoStack, redoStack } = get();
      if (redoStack.length === 0) return;
      const current = floors[fi];
      const next = redoStack[redoStack.length - 1];
      set({
        floors: floors.map((f, i) => i === fi ? next : f),
        undoStack: [...undoStack, cloneFloor(current)],
        redoStack: redoStack.slice(0, -1),
        selectedId: null,
      });
    },

    copySelected() {
      const { selectedId, fi, floors } = get();
      if (!selectedId) return;
      const item = floors[fi].furniture.find(f => f.id === selectedId);
      if (item) set({ clipboard: JSON.parse(JSON.stringify(item)) });
    },

    pasteClipboard() {
      const { clipboard } = get();
      if (!clipboard) return;
      const id = newId();
      const pasted: FurnitureItem = { ...clipboard, id, x: clipboard.x + 20, y: clipboard.y + 20 };
      upFloor(f => ({ ...f, furniture: [...f.furniture, pasted] }));
      set({ selectedId: id });
    },

    cutSelected() {
      const { selectedId } = get();
      if (!selectedId) return;
      get().copySelected();
      get().deleteFurniture(selectedId);
      set({ selectedId: null });
    },

    getData() {
      const { floors, nextId, fileCreatedAt } = get();
      const now = new Date().toISOString();
      const createdAt = fileCreatedAt ?? now;
      if (!fileCreatedAt) set({ fileCreatedAt: createdAt });
      return { version: DATA_VERSION, createdAt, lastModified: now, floors: JSON.parse(JSON.stringify(floors)), nextId };
    },

    load(input) {
      const data = parseData(input);
      set({
        floors: data.floors,
        nextId: data.nextId,
        fi: 0,
        selectedId: null,
        wallStartId: null,
        undoStack: [],
        redoStack: [],
        fileCreatedAt: data.createdAt ?? null,
      });
      return data;
    },

    clear() {
      set({
        floors: [emptyFloor()],
        nextId: 1,
        fi: 0,
        selectedId: null,
        wallStartId: null,
        undoStack: [],
        redoStack: [],
        fileCreatedAt: null,
      });
    },
  };
  });
}

// ── React bindings: one store per <FloorPlanner> ──────────────
export const StoreContext = createContext<PlannerStore | null>(null);

export function usePlannerStore(): PlannerStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error('Planner components must be rendered inside <FloorPlanner>');
  return s;
}

const identity = <T,>(s: T) => s;

export function useStore(): PlannerState;
export function useStore<T>(selector: (s: PlannerState) => T): T;
export function useStore<T>(selector?: (s: PlannerState) => T) {
  return useZustandStore(usePlannerStore(), (selector ?? identity) as (s: PlannerState) => T);
}
