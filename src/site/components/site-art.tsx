import { PUBLIC_SITE_THEME_PALETTES } from '@/lib/public-site-themes';

export function ThemeSwatches() {
  const palettes = Object.values(PUBLIC_SITE_THEME_PALETTES);
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-3 sm:gap-4">
      {palettes.map((palette) => (
        <div
          key={palette.primary}
          className="overflow-hidden rounded-2xl shadow-xl shadow-ink-900/30 ring-1 ring-white/20"
          style={{ backgroundColor: palette.bg }}
        >
          <div className="flex items-center gap-1.5 px-3 py-2.5" style={{ backgroundColor: palette.surface }}>
            <span className="size-2 rounded-full" style={{ backgroundColor: palette.primary }} />
            <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: palette.text, opacity: 0.35 }} />
          </div>
          <div className="space-y-2 p-3">
            <div className="h-14 rounded-lg sm:h-20" style={{ backgroundColor: palette.primary, opacity: 0.9 }} />
            <div className="h-1.5 w-4/5 rounded-full" style={{ backgroundColor: palette.text, opacity: 0.35 }} />
            <div className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: palette.text, opacity: 0.2 }} />
            <div className="h-5 w-12 rounded-full" style={{ backgroundColor: palette.primary }} />
          </div>
        </div>
      ))}
    </div>
  );
}
