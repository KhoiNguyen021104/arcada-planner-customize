import type { CSSProperties } from 'react';

// ── Document model ────────────────────────────────────────────
// World units: 1 unit = 1 cm (METER = 100).

export interface WallNode {
  id: number;
  x: number;
  y: number;
}

export interface Wall {
  id: number;
  a: number;
  b: number;
  exterior: boolean;
}

export interface FurnitureItem {
  id: number;
  /** Image key: a built-in SVG name or a key of the `images` prop. */
  path: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  zi: number;
}

export interface FloorState {
  nodes: WallNode[];
  walls: Wall[];
  furniture: FurnitureItem[];
}

/** Serializable plan: what save/load/onChange deal with. */
export interface PlannerData {
  version: string;
  createdAt?: string;
  lastModified?: string;
  floors: FloorState[];
  nextId: number;
}

// ── Catalog ───────────────────────────────────────────────────

export interface CatalogItem {
  name: string;
  /** Image key: a built-in SVG name or a key of the `images` prop. */
  imagePath: string;
  /** Size in meters. */
  width: number;
  height: number;
  zIndex?: number;
}

export interface CatalogCategory {
  name: string;
  items: CatalogItem[];
}

export interface Catalog {
  categories: CatalogCategory[];
}

export type ToolName = 'select' | 'wall' | 'erase';

// ── Package → host: events ────────────────────────────────────

export interface PlannerEventMap {
  /** Plan content changed (fires on every edit, including each drag step: debounce if you persist it). */
  change: { data: PlannerData };
  selectionChange: { item: FurnitureItem | null };
  toolChange: { tool: ToolName };
  floorChange: { index: number; count: number };
  historyChange: { canUndo: boolean; canRedo: boolean };
  furnitureAdd: { item: FurnitureItem; floor: number };
  furnitureUpdate: { item: FurnitureItem; floor: number };
  furnitureRemove: { id: number; floor: number };
  wallAdd: { wall: Wall; floor: number };
  wallRemove: { id: number; floor: number };
  /** The user pressed Save / Ctrl+S. If nobody handles it, the file is downloaded. */
  save: { json: string; data: PlannerData };
  /** A plan was loaded (by the user or by the host). */
  load: { data: PlannerData };
  print: Record<string, never>;
  error: { error: unknown; source: 'load' | 'initialData' | 'save' | 'print' };
}

export type PlannerEventType = keyof PlannerEventMap;

/** Discriminated union of every event, for a single catch-all listener. */
export type PlannerEvent = {
  [K in PlannerEventType]: { type: K } & PlannerEventMap[K];
}[PlannerEventType];

// ── Host → package: commands ──────────────────────────────────

export type PlannerCommand =
  | { type: 'setTool'; tool: ToolName }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'load'; data: string | PlannerData }
  | { type: 'clear' }
  | { type: 'addFurniture'; item: CatalogItem | string; x?: number; y?: number }
  | { type: 'updateFurniture'; id: number; changes: Partial<Omit<FurnitureItem, 'id'>> }
  | { type: 'removeFurniture'; id: number }
  | { type: 'select'; id: number | null }
  | { type: 'setFloor'; index: number }
  | { type: 'addFloor' }
  | { type: 'removeFloor' }
  | { type: 'setSnap'; size: number }
  | { type: 'setLabelsVisible'; visible: boolean }
  | { type: 'zoomToFit' }
  | { type: 'centerView' }
  | { type: 'save' }
  | { type: 'download'; filename?: string }
  | { type: 'print' };

/** Imperative API, obtained via `ref` (React) or `mountFloorPlanner` (any framework). */
export interface PlannerHandle {
  /** Send a command; same as calling the matching method. */
  dispatch(command: PlannerCommand): void;
  /** Subscribe to one event type, or '*' for all. Returns an unsubscribe function. */
  on<K extends PlannerEventType>(type: K, listener: (payload: PlannerEventMap[K]) => void): () => void;
  on(type: '*', listener: (event: PlannerEvent) => void): () => void;

  getData(): PlannerData;
  toJSON(): string;
  /** Throws if the data is not a valid plan. */
  load(data: string | PlannerData): void;
  clear(): void;

  getTool(): ToolName;
  setTool(tool: ToolName): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;

  /** Add an item (catalog item, or the imagePath of one) centered at x/y in cm, or at the view center. Returns its id. */
  addFurniture(item: CatalogItem | string, x?: number, y?: number): number;
  updateFurniture(id: number, changes: Partial<Omit<FurnitureItem, 'id'>>): void;
  removeFurniture(id: number): void;
  select(id: number | null): void;
  getSelected(): FurnitureItem | null;

  getFloor(): number;
  getFloorCount(): number;
  /** index may equal the floor count to append a floor. */
  setFloor(index: number): void;
  addFloor(): void;
  /** Returns false if it is the only floor. */
  removeFloor(): boolean;

  setSnap(sizeCm: number): void;
  setLabelsVisible(visible: boolean): void;
  zoomToFit(): void;
  centerView(): void;

  /** Same as the user pressing Save: emits 'save', downloads if nobody handles it. */
  save(): void;
  download(filename?: string): void;
  print(): Promise<void>;
}

export interface FloorPlannerProps {
  /** Plan to open on mount (JSON string or object). */
  initialData?: string | PlannerData;
  /** Replaces the built-in furniture catalog. */
  catalog?: Catalog;
  /** Extra / overriding images: imagePath → URL (data: URLs work). */
  images?: Record<string, string>;

  className?: string;
  style?: CSSProperties;
  /** Keyboard shortcuts while the planner has focus. Default true. */
  keyboardShortcuts?: boolean;
  /** Ask before the page is closed. Default false. */
  confirmOnLeave?: boolean;
  /** Default true. */
  showToolbar?: boolean;
  /** Default true. */
  showFurniturePanel?: boolean;

  /** Every event, as a discriminated union. */
  onEvent?: (event: PlannerEvent) => void;
  onChange?: (data: PlannerData) => void;
  /** Replaces the default file download when the user saves. */
  onSave?: (json: string, data: PlannerData) => void;
  /** Replaces the default file picker when the user presses Load. Return the plan, or null to cancel. */
  onLoadRequest?: () => string | PlannerData | null | undefined | Promise<string | PlannerData | null | undefined>;
  onSelectionChange?: (item: FurnitureItem | null) => void;
  onToolChange?: (tool: ToolName) => void;
  onFloorChange?: (index: number, count: number) => void;
  onError?: (error: unknown, source: PlannerEventMap['error']['source']) => void;
  /** Called once the planner is mounted, with its handle. */
  onReady?: (handle: PlannerHandle) => void;
}
