export const METER = 100;
export const WALL_THICKNESS = 20;
export const INTERIOR_WALL_THICKNESS = 16;
export const SNAP_SIZE = 10;
export const WORLD = 5000;

/** Layout of the built-in UI (px). */
export const TOOLBAR_W = 80;
export const PANEL_W = 260;
export const MOBILE_BAR_H = 56;
/** Below this container width the UI switches to its mobile layout. */
export const MOBILE_BREAKPOINT = 768;

export const DATA_VERSION = '2.0.0';

/** String values are part of the public API (events, commands). */
export enum Tool {
  Select = 'select',
  Remove = 'erase',
  WallAdd = 'wall',
}
