import {
  forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { EditorStage } from './ui/EditorStage';
import { Toolbar } from './ui/Toolbar';
import { FurniturePanel } from './ui/FurniturePanel';
import { SelectionPanel } from './ui/SelectionPanel';
import { PrintView } from './ui/PrintView';
import { createPlannerStore, StoreContext } from './store';
import { createController } from './controller';
import { ControllerContext } from './controllerContext';
import { ConfigContext, defaultCatalog, makeResolver, type PlannerConfig } from './config';
import { Tool } from './constants';
import type { FloorPlannerProps, PlannerHandle } from './types';
import './styles.css';

export const FloorPlanner = forwardRef<PlannerHandle, FloorPlannerProps>(function FloorPlanner(props, ref) {
  const {
    catalog, images, className, style,
    showToolbar = true, showFurniturePanel = true, confirmOnLeave = false,
  } = props;

  const propsRef = useRef(props);
  propsRef.current = props;

  const config = useMemo<PlannerConfig>(
    () => ({ catalog: catalog ?? defaultCatalog, resolveImage: makeResolver(images) }),
    [catalog, images],
  );
  const configRef = useRef(config);
  configRef.current = config;

  // One store + controller per planner instance.
  const [{ store, controller, initError }] = useState(() => {
    const store = createPlannerStore();
    const controller = createController(store, () => propsRef.current, () => configRef.current);
    let initError: unknown = null;
    if (props.initialData !== undefined) {
      try { store.getState().load(props.initialData); } catch (e) { initError = e; }
    }
    return { store, controller, initError };
  });

  useImperativeHandle(ref, () => controller, [controller]);

  useLayoutEffect(() => {
    store.setState({ showToolbar, showPanel: showFurniturePanel });
  }, [store, showToolbar, showFurniturePanel]);

  useEffect(() => {
    const stop = controller.attach();
    if (initError) controller.emit('error', { error: initError, source: 'initialData' });
    propsRef.current.onReady?.(controller);
    return stop;
  }, [controller, initError]);

  // Size from the container, not the window.
  const rootRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = rootRef.current!;
    let first = true;
    const apply = (w: number, h: number) => {
      store.getState().setViewport(w, h);
      if (first && w > 0 && h > 0) {
        first = false;
        const st = store.getState();
        if (st.floors.some(f => f.nodes.length || f.furniture.length)) st.zoomToFit();
        else st.centerView();
      }
    };
    apply(el.clientWidth, el.clientHeight);
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      apply(Math.round(width), Math.round(height));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [store]);

  useEffect(() => {
    if (!confirmOnLeave) return;
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', fn);
    return () => window.removeEventListener('beforeunload', fn);
  }, [confirmOnLeave]);

  // Shortcuts only while focus is inside this planner, so the host page keeps its own.
  function onKeyDown(e: ReactKeyboardEvent) {
    if (propsRef.current.keyboardShortcuts === false) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const s = store.getState();
    const mod = e.metaKey || e.ctrlKey;
    const code = e.code;

    if (mod && code === 'KeyS') { e.preventDefault(); controller.save(); }
    else if (mod && !e.shiftKey && code === 'KeyZ') { e.preventDefault(); s.undo(); }
    else if ((mod && e.shiftKey && code === 'KeyZ') || (mod && code === 'KeyY')) { e.preventDefault(); s.redo(); }
    else if (mod && code === 'KeyC') { if (s.selectedId) { e.preventDefault(); s.copySelected(); } }
    else if (mod && code === 'KeyV') { if (s.clipboard) { e.preventDefault(); s.pasteClipboard(); } }
    else if (mod && code === 'KeyX') { if (s.selectedId) { e.preventDefault(); s.cutSelected(); } }
    else if (code === 'Delete' || code === 'Backspace') {
      if (s.selectedId) { e.preventDefault(); s.deleteFurniture(s.selectedId); s.select(null); }
    }
    else if (code === 'Escape') { s.setWallStart(null); s.select(null); s.setTool(Tool.Select); }
  }

  return (
    <StoreContext.Provider value={store}>
      <ControllerContext.Provider value={controller}>
        <ConfigContext.Provider value={config}>
          <div
            ref={rootRef}
            className={'arcada-planner' + (className ? ' ' + className : '')}
            style={style}
            tabIndex={0}
            onKeyDown={onKeyDown}
          >
            <EditorStage />
            {showToolbar && <Toolbar />}
            {showFurniturePanel && <FurniturePanel />}
            <SelectionPanel />
            <PrintView />
          </div>
        </ConfigContext.Provider>
      </ControllerContext.Provider>
    </StoreContext.Provider>
  );
});

export default FloorPlanner;
