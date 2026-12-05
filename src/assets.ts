// Built-in furniture images, bundled into the package as SVG data URLs
// (no files to host, no base URL to configure).
const raw = import.meta.glob('./assets/2d/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

export const builtinImages: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(raw).map(([file, svg]) => [
    file.slice(file.lastIndexOf('/') + 1, -'.svg'.length),
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
  ]),
);

export const FALLBACK_IMAGE = 'generic-object';
