# Arcada Planner v2

A free, browser-based 2D floor plan editor. Draw walls, furnish rooms from a catalog of 80+ items, manage multiple floors, and print your plans — all from the browser, no install needed.

> **Credit:** This project is heavily inspired by (and shares its name with) the original [Arcada](https://github.com/mehanix/arcada) floor planner. We rewrote the entire codebase from scratch with a different tech stack and added new features.

![Editor overview](docs/screenshots/editor-overview.png)
<!-- TODO: replace with an actual screenshot -->

---

## How it works

### 1. Draw the walls

Select the **Wall** tool and click on the canvas to place nodes — walls are drawn automatically between them. Click on an existing wall to split it. Right-click a wall to mark it as **exterior** (thicker, darker).

![Wall drawing](docs/screenshots/wall-drawing.gif)
<!-- TODO: replace with a GIF -->

### 2. Furnish the rooms

Browse the catalog on the right panel: Bedroom, Kitchen, Living Room, Bathroom, Office, and more. Click any item to drop it on the canvas — it's auto-selected and ready to move.

![Furniture placement](docs/screenshots/furniture-catalog.gif)
<!-- TODO: replace with a GIF -->

### 3. Adjust everything

Click any furniture to select it. Drag to move, pull the corner handles to resize, or drag the top circle to rotate. The floating panel lets you type exact values in **cm** and **degrees**.

![Resize and rotate](docs/screenshots/resize-rotate.gif)
<!-- TODO: replace with a GIF -->

### 4. Multiple floors

Use the arrows in the toolbar to add and navigate floors. Each floor is independent — its own walls and furniture. Remove a floor with the trash icon.

![Multi-floor](docs/screenshots/multi-floor.png)
<!-- TODO: replace with a screenshot -->

### 5. Save, load, print

- **Save** your project as a `.arcada` file and load it back anytime
- **Ctrl+S** for quick save to browser storage
- **Print** renders all floors on A4 pages with measurements, ready for PDF or paper

![Print view](docs/screenshots/print-view.png)
<!-- TODO: replace with a screenshot -->

---

## Use as an npm package

```bash
npm install arcada-planner react react-dom konva react-konva
```

The furniture SVGs are bundled into the package: nothing to host. Give the planner a container with a height; it sizes itself to that container, not to the window.

```tsx
import { useRef } from 'react';
import { FloorPlanner, type PlannerHandle } from 'arcada-planner';
import 'arcada-planner/style.css';

export function Editor({ plan, onPersist }) {
  const planner = useRef<PlannerHandle>(null);
  return (
    <div style={{ height: 600 }}>
      <FloorPlanner
        ref={planner}
        initialData={plan}                     // JSON string or object
        onChange={(data) => onPersist(data)}   // every edit (debounce it)
        onSave={(json) => upload(json)}        // replaces the default download
        onSelectionChange={(item) => console.log(item)}
        onEvent={(e) => console.log(e.type, e)} // every event
      />
      <button onClick={() => planner.current?.dispatch({ type: 'addFurniture', item: 'couch' })}>
        Add couch
      </button>
    </div>
  );
}
```

### Events (planner → host)

Via props (`onChange`, `onSave`, `onSelectionChange`, `onToolChange`, `onFloorChange`, `onError`, or `onEvent` for all), or via `handle.on(type, fn)` / `handle.on('*', fn)`, which return an unsubscribe function.

| Event | Payload |
|---|---|
| `change` | `{ data }`: the whole plan, after every edit |
| `selectionChange` | `{ item \| null }` |
| `toolChange` | `{ tool: 'select' \| 'wall' \| 'erase' }` |
| `floorChange` | `{ index, count }` |
| `historyChange` | `{ canUndo, canRedo }` |
| `furnitureAdd` / `furnitureUpdate` | `{ item, floor }` |
| `furnitureRemove` | `{ id, floor }` |
| `wallAdd` / `wallRemove` | `{ wall, floor }` / `{ id, floor }` |
| `save` | `{ json, data }`: user pressed Save / Ctrl+S. The file is downloaded only if nobody handles it. |
| `load` | `{ data }` |
| `print` | `{}` |
| `error` | `{ error, source }` |

### Commands (host → planner)

With the handle from `ref` (or `onReady`): call methods such as `load`, `getData`, `toJSON`, `clear`, `setTool`, `undo`, `redo`, `addFurniture`, `updateFurniture`, `removeFurniture`, `select`, `setFloor`, `addFloor`, `removeFloor`, `setSnap`, `setLabelsVisible`, `zoomToFit`, `centerView`, `save`, `download`, `print`, or send the same as a command object: `handle.dispatch({ type: 'setTool', tool: 'wall' })`.

### Other props

`catalog` (replace the furniture catalog), `images` (`imagePath → URL` for your own items), `showToolbar`, `showFurniturePanel`, `keyboardShortcuts` (default on, only while the planner has focus), `confirmOnLeave`, `onLoadRequest` (replace the file picker), `className`, `style`.

### Without React components (Vue, Angular, plain JS)

```js
import { mountFloorPlanner } from 'arcada-planner';
import 'arcada-planner/style.css';

const planner = mountFloorPlanner(document.getElementById('planner'), { initialData });
planner.on('change', ({ data }) => save(data));
planner.dispatch({ type: 'zoomToFit' });
// planner.update({ showToolbar: false }); planner.unmount();
```

### Building the package

```bash
npm run build:lib   # dist/: index.js (ESM), index.cjs, style.css, types/
npm pack            # try the tarball in another app before publishing
npm run dev         # demo page (demo/main.tsx)
```

---

## Tools

| Tool | What it does |
|---|---|
| **Select** | Click to select, drag to move, pull handles to resize/rotate, drag wall nodes to reshape |
| **Wall** | Click to place wall nodes, click on walls to split them |
| **Erase** | Click any element to delete it |

## Controls

| Input | Action |
|---|---|
| **Right-click drag** | Pan the canvas |
| **Scroll wheel** | Zoom in / out |
| **Right-click on wall** | Toggle exterior / interior |
| **Snap dropdown** | Set snap precision: Off, 5, 10, 25, or 50 cm |

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| **Escape** | Return to Select tool |
| **Ctrl+S** | Quick save |
| **Ctrl+Z** | Undo |
| **Ctrl+Shift+Z** / **Ctrl+Y** | Redo |
| **Ctrl+C / V / X** | Copy / Paste / Cut furniture |
| **Delete** | Remove selected furniture |

---

## Gallery

<!-- TODO: add your screenshots and GIFs here -->

| | | |
|---|---|---|
| ![](docs/screenshots/editor-overview.png) | ![](docs/screenshots/wall-drawing.gif) | ![](docs/screenshots/furniture-catalog.gif) |
| Editor overview | Drawing walls | Placing furniture |
| ![](docs/screenshots/resize-rotate.gif) | ![](docs/screenshots/multi-floor.png) | ![](docs/screenshots/print-view.png) |
| Resize & rotate | Multiple floors | Print view |

---

## For developers

- [ARCHITECTURE.md](ARCHITECTURE.md) — how the code works under the hood
- [DEPLOY.md](DEPLOY.md) — how to build and deploy to GitHub Pages

---

## License

MIT
