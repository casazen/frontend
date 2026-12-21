import { sitePageById } from './site-pages';

// Only these public how-to articles are promoted when the production site is enabled.
const GUIDES = [
  'canali-channel-manager', 'ospiti-checkin', 'alloggiati-istat',
  'imposta-soggiorno-documenti', 'sito-prenotazione',
] as const;

export function isManualGuide(path: string) {
  return GUIDES.some(slug => path === `/guida/${slug}.html`);
}

export function productionGuides(origin: string | null, env: string | undefined) {
  if (env !== 'production' || !origin) return [];
  return GUIDES.map(slug => {
    const path = `/guida/${slug}.html`;
    const channels = slug === 'canali-channel-manager';
    return {
      path,
      canonical: origin + path,
      product: sitePageById(channels ? 'channels' : 'shortRent').path,
      label: channels ? 'Channel manager per case vacanze' : 'PMS per case vacanze e affitti brevi',
    };
  });
}

export function prepareGuide(html: string, guide: ReturnType<typeof productionGuides>[number]) {
  const robots = '<meta name="robots" content="noindex, follow">';
  const footer = '<footer class="gd-foot">';
  if (!html.includes(robots) || !html.includes(footer) || html.includes('rel="canonical"')) {
    throw new Error(`Unexpected guide template for ${guide.path}`);
  }
  return html
    .replace(robots, `<meta name="robots" content="index, follow">\n<link rel="canonical" href="${guide.canonical}">`)
    .replace(footer, `${footer}\n  <p><a data-guide-product href="${guide.product}">${guide.label} · CasaZen</a></p>`);
}
