import { publicMarketingApi } from '@/api/public-marketing.api';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reported = new Set<string>();

// A post or a copied text links the public page itself, tagged utm_source=casazen and utm_campaign=<content id>: the page reports the
// visit once per load. Nothing is stored in the browser; the server applies the same filters as the redirect link (previews, repeats).
export function reportMarketingVisit(search: string = window.location.search): void {
  const params = new URLSearchParams(search);
  const campaign = params.get('utm_campaign')?.trim() ?? '';
  if (params.get('utm_source') !== 'casazen' || !GUID.test(campaign) || reported.has(campaign.toLowerCase())) return;
  reported.add(campaign.toLowerCase());
  publicMarketingApi.visit(campaign).catch(() => {
    // The count is best effort: the visitor's page never waits on it or shows its failure.
  });
}
