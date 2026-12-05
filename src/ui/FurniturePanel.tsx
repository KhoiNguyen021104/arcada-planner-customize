import { useState, useCallback } from 'react';
import { Sofa, X } from 'lucide-react';
import { useStore } from '../store';
import { useConfig } from '../config';
import type { CatalogItem } from '../types';

export function FurniturePanel() {
  const [catIndex, setCatIndex] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useStore(s => s.isMobile());
  const addFurniture = useStore(s => s.addFurniture);
  const viewCenter   = useStore(s => s.viewCenter);
  const { catalog, resolveImage } = useConfig();
  const visibleCats = catalog.categories.map(c => c.name === 'Wall' ? { ...c, name: 'Openings' } : c);
  const current = visibleCats[Math.min(catIndex, visibleCats.length - 1)];

  const addItem = useCallback((item: CatalogItem) => {
    const { x: cx, y: cy } = viewCenter();
    const x = cx + (Math.random() - 0.5) * 60;
    const y = cy + (Math.random() - 0.5) * 60;
    addFurniture(item, x, y);
    if (isMobile) setMobileOpen(false);
  }, [isMobile, viewCenter, addFurniture]);

  return (
    <>
      {/* Mobile toggle button */}
      <button
        className={'mobile-panel-toggle' + (mobileOpen ? ' active' : '')}
        onClick={() => setMobileOpen(o => !o)}
      >
        {mobileOpen ? <X size={20} /> : <Sofa size={20} />}
      </button>

      {/* Backdrop on mobile when open */}
      {isMobile && mobileOpen && (
        <div className="mobile-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      <div className={'furniture-panel' + (isMobile && !mobileOpen ? ' mobile-closed' : '')}>
        <div className="cat-list">
          {visibleCats.map((c, i) => (
            <button
              key={c.name}
              className={'cat-list-btn' + (i === catIndex ? ' active' : '')}
              onClick={() => setCatIndex(i)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="items-grid">
          {current?.items.map(item => (
            <button key={item.name} className="furniture-item" onClick={() => addItem(item)}>
              <img src={resolveImage(item.imagePath)} alt={item.name} draggable={false} />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
