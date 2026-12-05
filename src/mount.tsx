import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { FloorPlanner } from './FloorPlanner';
import type { FloorPlannerProps, PlannerHandle } from './types';

export interface MountedFloorPlanner extends PlannerHandle {
  /** Re-render with new props (merged into the current ones). */
  update(props: Partial<FloorPlannerProps>): void;
  unmount(): void;
}

/**
 * Mount the planner into a DOM element, for hosts that do not use React
 * (Vue, Angular, Svelte, plain JS). React itself is still required as a dependency.
 */
export function mountFloorPlanner(element: HTMLElement, props: FloorPlannerProps = {}): MountedFloorPlanner {
  const root = createRoot(element);
  const ref = createRef<PlannerHandle>();
  let current = props;
  const render = () => root.render(<FloorPlanner ref={ref} {...current} />);
  flushSync(render); // ref is set when this returns

  const handle = ref.current;
  if (!handle) throw new Error('FloorPlanner failed to mount');

  return Object.assign(Object.create(null) as object, handle, {
    update(next: Partial<FloorPlannerProps>) { current = { ...current, ...next }; render(); },
    unmount() { root.unmount(); },
  }) as MountedFloorPlanner;
}
