import type { SearchPage, SearchReport, SearchWindow } from '@/types/seo.types';

const checkedAt = '2026-03-01T09:15:00Z';
function page(path: string, group: string, status: string, comune: string | null = null): SearchPage {
  return {
    path, group, comune, published: comune ? true : null, inSitemap: true, error: null, lostIndex: false,
    inspection: {
      status, checkedAt, lastCrawl: status === 'unknown' ? null : '2026-02-20T08:30:00Z',
      reason: null, canonical: null, declaredCanonical: null, inspectionUrl: null,
    },
  };
}

function period(market: SearchWindow['market'], factor: number, previous: boolean): SearchWindow {
  const scale = previous ? factor : factor * 2;
  const counts = (clicks: number, impressions: number) => ({ clicks: clicks * scale, impressions: impressions * scale });
  return {
    market, start: previous ? '2026-01-01' : '2026-01-29', end: previous ? '2026-01-28' : '2026-02-25',
    total: counts(14, 310), byPath: { '/pms-ai': counts(12, 210), '/p/tassa-soggiorno/como': counts(0, 4) },
    byIntent: { brand: counts(8, 100), software: counts(4, 140), guides: counts(1, 25), stays: counts(0, 10) },
    pagesTruncated: false, queriesTruncated: false,
  };
}

export const searchExample: SearchReport = {
  state: 'ready', attemptedAt: checkedAt, updatedAt: checkedAt, origin: null,
  pages: [
    page('/affitti-brevi', 'product', 'unknown'),
    page('/p/tassa-soggiorno/como', 'tax', 'crawled', 'Como'),
    page('/pms-ai', 'product', 'indexed'),
  ],
  windows: [period('ita', 1, false), period('ita', 1, true), period('all', 2, false), period('all', 2, true)],
};
