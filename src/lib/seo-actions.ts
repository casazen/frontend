import { isTrackedManualGuide } from '@/site/site-guides';
import { recordAction, type SiteAction } from '@/api/seo-actions.api';
import { hasConsent } from './cookie-consent';
import { SITE_PAGES } from '@/site/site-pages';

const touch = 'casazen:seo-entry';
const localGuide = /^\/p\/(?:affitti-brevi(?:\/[a-z0-9-]+\/[a-z0-9-]+)?|tassa-soggiorno\/[a-z0-9-]+)$/;
const guide = (path: string) => localGuide.test(path) || isTrackedManualGuide(path);
const sources = ['assistant', 'google', 'bing', 'unknown', 'other'];
function source() {
  if (!document.referrer) return 'unknown';
  const ref = new URL(document.referrer);
  if (ref.origin === location.origin) return 'unknown';
  if (/(^|\.)(chatgpt\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/.test(ref.hostname)) return 'assistant';
  if (/(^|\.)google\.(it|com)$/.test(ref.hostname)) return 'google';
  return /(^|\.)bing\.com$/.test(ref.hostname) ? 'bing' : 'other';
}

export function trackAction(event: SiteAction) {
  if (!hasConsent('statistics')) return;
  try {
    let path = window.location.pathname;
    if (!guide(path) && !SITE_PAGES.some(p => p.path === path)) return;
    let channel = source();
    if (event === 'guide_to_pms') {
      if (!guide(path)) return;
      sessionStorage.setItem(touch, JSON.stringify({ path, channel, until: Date.now() + 1800000 }));
    } else {
      const prior = JSON.parse(sessionStorage.getItem(touch) ?? 'null');
      if (prior?.until > Date.now() && guide(prior.path) && sources.includes(prior.channel) &&
        document.referrer && new URL(document.referrer).origin === location.origin) {
        path = prior.path;
        channel = prior.channel;
      } else sessionStorage.removeItem(touch);
    }
    recordAction(event, path, channel);
  } catch { /* Storage restrictions, unsupported browsers and blocked trackers must never interrupt a gesture. */ }
}
