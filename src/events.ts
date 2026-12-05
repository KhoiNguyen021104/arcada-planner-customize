import type { PlannerEvent, PlannerEventMap, PlannerEventType } from './types';

type AnyListener = (payload: never) => void;

export class Emitter {
  private listeners = new Map<string, Set<AnyListener>>();

  on(type: string, fn: AnyListener): () => void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => { set!.delete(fn); };
  }

  has(type: PlannerEventType): boolean {
    return (this.listeners.get(type)?.size ?? 0) > 0;
  }

  emit<K extends PlannerEventType>(type: K, payload: PlannerEventMap[K]): void {
    const event = { type, ...payload } as PlannerEvent;
    for (const fn of [...(this.listeners.get(type) ?? [])]) safeCall(fn, payload);
    for (const fn of [...(this.listeners.get('*') ?? [])]) safeCall(fn, event);
  }
}

function safeCall(fn: AnyListener, arg: unknown) {
  // A throwing host listener must not break the editor.
  try { (fn as (a: unknown) => void)(arg); } catch (e) { console.error('[floor-planner] listener error', e); }
}
