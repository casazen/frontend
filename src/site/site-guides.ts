import { sitePageById } from './site-pages';

// Keep the action allowlist aligned with SeoActions.IsManual. Indexing a guide does not enable tracking.
const TRACKED = [
  'canali-channel-manager', 'ospiti-checkin', 'alloggiati-istat',
  'imposta-soggiorno-documenti', 'sito-prenotazione',
] as const;

export function isTrackedManualGuide(path: string) {
  return TRACKED.some(slug => path === `/guida/${slug}.html`);
}

const PRODUCTS = {
  channels: 'Channel manager per case vacanze',
  shortRent: 'PMS per case vacanze e affitti brevi',
  longRent: 'Gestione degli affitti lunghi',
  suppliers: 'Servizi e vetrine per fornitori',
  features: 'Funzionalità del gestionale',
  hostTools: 'Calcolo del rendimento degli affitti brevi',
} as const;

const PUBLIC_GUIDES: ReadonlyArray<readonly [string, keyof typeof PRODUCTS]> = [
  ...TRACKED.map(slug => [slug, slug === 'canali-channel-manager' ? 'channels' : 'shortRent'] as const),
  ['cin-identificazione-ticino', 'shortRent'],
  ['dominio-incorpora', 'shortRent'],
  ['prenotazioni', 'shortRent'],
  ['prezzi-tariffe', 'hostTools'],
  ['portale-ospite', 'shortRent'],
  ['messaggi-recensioni', 'shortRent'],
  ['affitti-lunghi', 'longRent'],
  ['contratti', 'longRent'],
  ['canoni-scadenze', 'longRent'],
  ['report-commercialista', 'features'],
  ['agenzie-proprietari', 'features'],
  ['vetrina-fornitore', 'suppliers'],
];

export function productionGuides(origin: string | null, env: string | undefined) {
  if (env !== 'production' || !origin) return [];
  return PUBLIC_GUIDES.map(([slug, product]) => {
    const path = `/guida/${slug}.html`;
    return {
      path,
      canonical: origin + path,
      product: sitePageById(product).path,
      label: PRODUCTS[product],
      tracked: isTrackedManualGuide(path),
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
