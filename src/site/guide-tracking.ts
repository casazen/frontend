import { trackAction } from '@/lib/seo-actions';

// This module is added only to public guides at prerender time.
document.querySelector<HTMLAnchorElement>('[data-guide-product]')?.addEventListener('click', () => trackAction('guide_to_pms'));
