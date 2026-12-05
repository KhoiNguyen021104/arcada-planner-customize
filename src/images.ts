import { useEffect, useState } from 'react';

// Shared across planner instances: keyed by URL, so identical images load once.
const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => { cache.set(src, el); pending.delete(src); resolve(el); };
      el.onerror = () => { pending.delete(src); reject(new Error('Failed to load image: ' + src.slice(0, 80))); };
      el.src = src;
    });
    pending.set(src, p);
  }
  return p;
}

export function getCachedImage(src: string): HTMLImageElement | null {
  return cache.get(src) ?? null;
}

export function useImage(src: string): HTMLImageElement | null {
  const [img, setImg] = useState(() => cache.get(src) ?? null);
  useEffect(() => {
    let alive = true;
    const hit = cache.get(src);
    if (hit) { setImg(hit); return; }
    setImg(null);
    loadImage(src).then(el => { if (alive) setImg(el); }, () => {});
    return () => { alive = false; };
  }, [src]);
  return img;
}
