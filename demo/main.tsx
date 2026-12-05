// Demo / dev page: the planner full-screen, plus a log of the events it sends.
import { useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { FloorPlanner, type PlannerHandle, type PlannerEvent } from '../src';

const STORAGE_KEY = 'arcada-autosave';

function Demo() {
  const planner = useRef<PlannerHandle>(null);

  const log = (e: PlannerEvent) => {
    if (e.type !== 'change' && e.type !== 'furnitureUpdate') console.debug('[planner]', e.type, e);
  };

  return (
    <FloorPlanner
      ref={planner}
      style={{ position: 'fixed', inset: 0, height: 'auto' }}
      initialData={localStorage.getItem(STORAGE_KEY) ?? undefined}
      confirmOnLeave
      onEvent={log}
      onSave={(json) => {
        localStorage.setItem(STORAGE_KEY, json);
        planner.current?.download();
      }}
      onError={(err, source) => alert(`${source}: ${err instanceof Error ? err.message : err}`)}
      onReady={(h) => { (window as unknown as { planner: PlannerHandle }).planner = h; }}
    />
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
