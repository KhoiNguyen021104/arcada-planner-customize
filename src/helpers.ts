import { SNAP_SIZE, WALL_THICKNESS } from './constants';
import type { FloorState } from './types';

export function snap(val: number): number {
  const rest = val % SNAP_SIZE;
  return rest < SNAP_SIZE / 2 ? val - rest : val - rest + SNAP_SIZE;
}

export function snapPt(x: number, y: number, doSnap: boolean): { x: number; y: number } {
  if (!doSnap) return { x: Math.round(x), y: Math.round(y) };
  return { x: snap(x), y: snap(y) };
}

export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

export function angleDeg(ax: number, ay: number, bx: number, by: number): number {
  return Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
}

/** Transform a point from item-local space to world space (accounting for rotation around item origin) */
export function localToWorld(lx: number, ly: number, ox: number, oy: number, rotDeg: number): { x: number; y: number } {
  const rad = rotDeg * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { x: ox + lx * cos - ly * sin, y: oy + lx * sin + ly * cos };
}

/** Transform a point from world space to item-local space */
export function worldToLocal(wx: number, wy: number, ox: number, oy: number, rotDeg: number): { x: number; y: number } {
  const rad = -rotDeg * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = wx - ox;
  const dy = wy - oy;
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

/** Bounding box of a floor's walls and furniture (world units), or null when empty. */
export function floorBounds(floor: FloorState): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (floor.nodes.length === 0 && floor.furniture.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  for (const n of floor.nodes) {
    minX = Math.min(minX, n.x - WALL_THICKNESS);
    minY = Math.min(minY, n.y - WALL_THICKNESS);
    maxX = Math.max(maxX, n.x + WALL_THICKNESS);
    maxY = Math.max(maxY, n.y + WALL_THICKNESS);
  }

  for (const f of floor.furniture) {
    const rad = f.rot * Math.PI / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const corners = [
      { x: f.x, y: f.y },
      { x: f.x + f.w * cos, y: f.y + f.w * sin },
      { x: f.x - f.h * sin, y: f.y + f.h * cos },
      { x: f.x + f.w * cos - f.h * sin, y: f.y + f.w * sin + f.h * cos },
    ];
    for (const c of corners) {
      minX = Math.min(minX, c.x); minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x); maxY = Math.max(maxY, c.y);
    }
  }

  return { minX, minY, maxX, maxY };
}
