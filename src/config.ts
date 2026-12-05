import { createContext, useContext } from 'react';
import defaultCatalogJson from './catalog.json';
import { builtinImages, FALLBACK_IMAGE } from './assets';
import type { Catalog } from './types';

export const defaultCatalog = defaultCatalogJson as Catalog;

export interface PlannerConfig {
  catalog: Catalog;
  resolveImage(path: string): string;
}

export function makeResolver(images?: Record<string, string>) {
  return (path: string) => images?.[path] ?? builtinImages[path] ?? builtinImages[FALLBACK_IMAGE];
}

export const ConfigContext = createContext<PlannerConfig>({
  catalog: defaultCatalog,
  resolveImage: makeResolver(),
});

export const useConfig = () => useContext(ConfigContext);
