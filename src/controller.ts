import { flushSync } from 'react-dom';
import { Emitter } from './events';
import { loadImage } from './images';
import { Tool } from './constants';
import type { PlannerStore, PlannerState } from './store';
import type {
  CatalogItem, FloorPlannerProps, FurnitureItem, PlannerCommand, PlannerData,
  PlannerEvent, PlannerEventMap, PlannerEventType, PlannerHandle, ToolName,
} from './types';
import type { PlannerConfig } from './config';

export interface Controller extends PlannerHandle {
  /** User pressed Load (button). */
  requestLoad(): Promise<void>;
  /** Start forwarding store changes as events. Returns a stop function. */
  attach(): () => void;
  emit<K extends PlannerEventType>(type: K, payload: PlannerEventMap[K]): void;
}

const nextFrame = () => new Promise<void>(r => requestAnimationFrame(() => r()));

function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function pickFile(): Promise<string | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,.arcada';
    input.onchange = async () => {
      const file = input.files?.item(0);
      resolve(file ? await file.text() : null);
    };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export function createController(
  store: PlannerStore,
  getProps: () => FloorPlannerProps,
  getConfig: () => PlannerConfig,
): Controller {
  const emitter = new Emitter();
  const s = () => store.getState();

  /** Emit to `on()` listeners and to the matching React props. */
  function emit<K extends PlannerEventType>(type: K, payload: PlannerEventMap[K]) {
    emitter.emit(type, payload);
    const p = getProps();
    try {
      p.onEvent?.({ type, ...payload } as PlannerEvent);
      const e = { type, ...payload } as PlannerEvent;
      switch (e.type) {
        case 'change': p.onChange?.(e.data); break;
        case 'save': p.onSave?.(e.json, e.data); break;
        case 'selectionChange': p.onSelectionChange?.(e.item); break;
        case 'toolChange': p.onToolChange?.(e.tool); break;
        case 'floorChange': p.onFloorChange?.(e.index, e.count); break;
        case 'error': p.onError ? p.onError(e.error, e.source) : console.error('[floor-planner]', e.source, e.error); break;
      }
    } catch (err) {
      console.error('[floor-planner] callback error', err);
    }
  }

  function findCatalogItem(path: string): CatalogItem | undefined {
    for (const c of getConfig().catalog.categories)
      for (const it of c.items) if (it.imagePath === path) return it;
  }

  /** Turn store transitions into public events. */
  function diff(next: PlannerState, prev: PlannerState) {
    if (next.floors !== prev.floors || next.fi !== prev.fi) {
      if (next.fi !== prev.fi || next.floors.length !== prev.floors.length)
        emit('floorChange', { index: next.fi, count: next.floors.length });

      const a = prev.floors[next.fi], b = next.floors[next.fi];
      if (a && b && a !== b && next.fi === prev.fi) {
        const floor = next.fi;
        if (a.furniture !== b.furniture) {
          const old = new Map(a.furniture.map(f => [f.id, f]));
          const now = new Set(b.furniture.map(f => f.id));
          for (const f of b.furniture) {
            const o = old.get(f.id);
            if (!o) emit('furnitureAdd', { item: f, floor });
            else if (o !== f) emit('furnitureUpdate', { item: f, floor });
          }
          for (const id of old.keys()) if (!now.has(id)) emit('furnitureRemove', { id, floor });
        }
        if (a.walls !== b.walls) {
          const old = new Set(a.walls.map(w => w.id));
          const now = new Set(b.walls.map(w => w.id));
          for (const w of b.walls) if (!old.has(w.id)) emit('wallAdd', { wall: w, floor });
          for (const id of old) if (!now.has(id)) emit('wallRemove', { id, floor });
        }
      }
      if (next.floors !== prev.floors) emit('change', { data: next.getData() });
    }
    if (next.selectedId !== prev.selectedId)
      emit('selectionChange', { item: selectedOf(next) });
    if (next.tool !== prev.tool) emit('toolChange', { tool: next.tool as ToolName });
    const hist = (st: PlannerState) => `${st.undoStack.length > 0}|${st.redoStack.length > 0}`;
    if (hist(next) !== hist(prev))
      emit('historyChange', { canUndo: next.undoStack.length > 0, canRedo: next.redoStack.length > 0 });
  }

  function selectedOf(st: PlannerState): FurnitureItem | null {
    if (st.selectedId === null) return null;
    return st.floors[st.fi].furniture.find(f => f.id === st.selectedId) ?? null;
  }

  const ctl: Controller = {
    emit,
    attach: () => store.subscribe(diff),

    dispatch(cmd: PlannerCommand) {
      switch (cmd.type) {
        case 'setTool': return ctl.setTool(cmd.tool);
        case 'undo': return ctl.undo();
        case 'redo': return ctl.redo();
        case 'load': return ctl.load(cmd.data);
        case 'clear': return ctl.clear();
        case 'addFurniture': ctl.addFurniture(cmd.item, cmd.x, cmd.y); return;
        case 'updateFurniture': return ctl.updateFurniture(cmd.id, cmd.changes);
        case 'removeFurniture': return ctl.removeFurniture(cmd.id);
        case 'select': return ctl.select(cmd.id);
        case 'setFloor': return ctl.setFloor(cmd.index);
        case 'addFloor': return ctl.addFloor();
        case 'removeFloor': ctl.removeFloor(); return;
        case 'setSnap': return ctl.setSnap(cmd.size);
        case 'setLabelsVisible': return ctl.setLabelsVisible(cmd.visible);
        case 'zoomToFit': return ctl.zoomToFit();
        case 'centerView': return ctl.centerView();
        case 'save': return ctl.save();
        case 'download': return ctl.download(cmd.filename);
        case 'print': void ctl.print(); return;
        default: throw new Error('Unknown planner command: ' + (cmd as { type: string }).type);
      }
    },

    on(type: string, listener: (arg: never) => void) {
      return emitter.on(type, listener);
    },

    getData: () => s().getData(),
    toJSON: () => JSON.stringify(s().getData()),
    load(input) {
      const data = s().load(input);
      emit('load', { data });
    },
    clear: () => s().clear(),

    getTool: () => s().tool as ToolName,
    setTool(tool) {
      if (!Object.values(Tool).includes(tool as Tool)) throw new Error('Unknown tool: ' + tool);
      s().setTool(tool as Tool);
    },
    undo: () => s().undo(),
    redo: () => s().redo(),
    canUndo: () => s().undoStack.length > 0,
    canRedo: () => s().redoStack.length > 0,

    addFurniture(item, x, y) {
      const it = typeof item === 'string' ? findCatalogItem(item) : item;
      if (!it) throw new Error('No catalog item with imagePath: ' + item);
      const c = x === undefined || y === undefined ? s().viewCenter() : { x, y };
      return s().addFurniture(it, c.x, c.y);
    },
    updateFurniture: (id, changes) => s().updateFurniture(id, changes),
    removeFurniture(id) {
      if (s().selectedId === id) s().select(null);
      s().deleteFurniture(id);
    },
    select: (id) => s().select(id),
    getSelected: () => selectedOf(s()),

    getFloor: () => s().fi,
    getFloorCount: () => s().floors.length,
    setFloor: (index) => s().setFloor(index),
    addFloor: () => s().setFloor(s().floors.length),
    removeFloor: () => s().removeFloor(),

    setSnap: (size) => s().setSnapSize(Math.max(0, size)),
    setLabelsVisible(visible) { if (s().labelsVisible !== visible) s().toggleLabels(); },
    zoomToFit: () => s().zoomToFit(),
    centerView: () => s().centerView(),

    save() {
      try {
        const data = s().getData();
        const json = JSON.stringify(data);
        emit('save', { json, data });
        // Default action only when nobody on the host side handles saving.
        if (!getProps().onSave && !emitter.has('save')) downloadText(json, 'floor-plan.arcada');
      } catch (error) {
        emit('error', { error, source: 'save' });
      }
    },
    download(filename = 'floor-plan.arcada') {
      downloadText(ctl.toJSON(), filename);
    },

    async requestLoad() {
      try {
        const onLoadRequest = getProps().onLoadRequest;
        const src = onLoadRequest ? await onLoadRequest() : await pickFile();
        if (src == null) return;
        ctl.load(src);
      } catch (error) {
        emit('error', { error, source: 'load' });
      }
    },

    async print() {
      if (s().printing) return;
      try {
        emit('print', {});
        const { resolveImage } = getConfig();
        const paths = new Set(s().floors.flatMap(f => f.furniture.map(i => i.path)));
        await Promise.all([...paths].map(p => loadImage(resolveImage(p)).catch(() => null)));
        flushSync(() => store.setState({ printing: true }));
        await nextFrame(); await nextFrame(); // let Konva draw the print stages
        const body = document.body;
        body.classList.add('arcada-printing');
        await new Promise<void>(resolve => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            window.removeEventListener('afterprint', finish);
            body.classList.remove('arcada-printing');
            store.setState({ printing: false });
            resolve();
          };
          window.addEventListener('afterprint', finish);
          window.print();
          // Browsers where print() does not block and afterprint never fires.
          setTimeout(finish, 60_000);
        });
      } catch (error) {
        document.body.classList.remove('arcada-printing');
        store.setState({ printing: false });
        emit('error', { error, source: 'print' });
      }
    },
  };

  return ctl;
}
