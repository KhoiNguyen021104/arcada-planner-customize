import { createPortal } from 'react-dom';
import { Stage, Layer, Rect, Line, Text, Image as KImage, Circle, Group } from 'react-konva';
import { useStore } from '../store';
import { useConfig } from '../config';
import { getCachedImage } from '../images';
import { WALL_THICKNESS, INTERIOR_WALL_THICKNESS, METER } from '../constants';
import { dist, angleDeg, floorBounds } from '../helpers';
import type { FloorState } from '../types';

const PAGE_W = 794;  // A4 at 96dpi
const PAGE_H = 1123;
const PAD = 60;

// Images are preloaded by controller.print() before this renders.
function PrintFloor({ floor, index }: { floor: FloorState; index: number }) {
  const { resolveImage } = useConfig();
  const bounds = floorBounds(floor);

  if (!bounds) {
    return (
      <div className="print-page">
        <h2>Floor {index}</h2>
        <p style={{ color: '#999' }}>Empty floor</p>
      </div>
    );
  }

  const contentW = bounds.maxX - bounds.minX;
  const contentH = bounds.maxY - bounds.minY;
  const drawW = PAGE_W - PAD * 2;
  const drawH = PAGE_H - PAD * 2 - 40; // 40px for title
  const scaleVal = Math.min(drawW / contentW, drawH / contentH, 1);
  const offsetX = PAD + (drawW - contentW * scaleVal) / 2 - bounds.minX * scaleVal;
  const offsetY = PAD + 40 + (drawH - contentH * scaleVal) / 2 - bounds.minY * scaleVal;

  return (
    <div className="print-page">
      <h2 style={{ textAlign: 'center', fontSize: 16, fontWeight: 600, padding: '12px 0 4px', margin: 0 }}>
        Floor {index}
      </h2>
      <Stage width={PAGE_W} height={PAGE_H - 40} x={offsetX} y={offsetY - 40} scaleX={scaleVal} scaleY={scaleVal}>
        <Layer listening={false}>
          {/* Walls */}
          {floor.walls.map(w => {
            const na = floor.nodes.find(n => n.id === w.a);
            const nb = floor.nodes.find(n => n.id === w.b);
            if (!na || !nb) return null;
            const length = dist(na.x, na.y, nb.x, nb.y);
            const angle = angleDeg(na.x, na.y, nb.x, nb.y);
            const thick = w.exterior ? WALL_THICKNESS : INTERIOR_WALL_THICKNESS;
            const fill = w.exterior ? '#b8a89a' : '#d4c4b8';
            const meters = Math.max(0, (length - WALL_THICKNESS) / METER).toFixed(2);
            return (
              <Group key={w.id} x={na.x} y={na.y} rotation={angle}>
                <Rect x={0} y={-thick / 2} width={length} height={thick} fill={fill} stroke="#1a1a1a" strokeWidth={1} />
                {length > 30 && (
                  <Text text={meters + ' m'} fontSize={11} fill="#555" x={length / 2} y={thick / 2 + 4} offsetX={meters.length * 3} />
                )}
              </Group>
            );
          })}

          {/* Nodes */}
          {floor.nodes.map(n => (
            <Circle key={n.id} x={n.x} y={n.y} radius={6} fill="#444" stroke="#222" strokeWidth={1} />
          ))}

          {/* Furniture */}
          {floor.furniture.map(f => {
            const img = getCachedImage(resolveImage(f.path));
            return (
              <Group key={f.id} x={f.x} y={f.y} rotation={f.rot}>
                {img ? <KImage image={img} width={f.w} height={f.h} /> : <Rect width={f.w} height={f.h} fill="#eee" stroke="#ccc" strokeWidth={1} />}
              </Group>
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
}

/** Rendered into <body> only while printing, so the host page is not printed with it. */
export function PrintView() {
  const floors   = useStore(s => s.floors);
  const printing = useStore(s => s.printing);
  if (!printing) return null;

  return createPortal(
    <div className="arcada-print-root">
      {floors.map((floor, i) => (
        <PrintFloor key={i} floor={floor} index={i} />
      ))}
    </div>,
    document.body,
  );
}
