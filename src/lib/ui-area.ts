const UI_AREAS = ['short-rent', 'long-rent', 'supplier', 'admin', 'account'] as const;

export type UiArea = (typeof UI_AREAS)[number];

export function uiAreaFromPath(pathname: string): UiArea | null {
  const [, root, segment] = pathname.split('/');
  if (root !== 'app') return null;
  // Impostazioni is not an area of its own: it configures the short rentals and wears their accent.
  if (segment === 'settings') return 'short-rent';
  return UI_AREAS.find((area) => area === segment) ?? null;
}
