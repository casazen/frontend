import type { MarketingTemplate } from '@/api/marketing-templates.api';

export const template = (change: Partial<MarketingTemplate> = {}): MarketingTemplate => ({
  key: 'autumn',
  id: null,
  kind: 'preset',
  language: 'it',
  name: 'Autunno in casa',
  description: 'Un invito per i weekend d’autunno.',
  theme: 'season',
  months: [9, 10, 11],
  inputs: [],
  audiences: ['returning', 'summerGuests'],
  cover: true,
  content: {
    subject: 'L’autunno a {{property_name}}',
    preheader: 'Foglie e camino',
    headline: 'Torna in autunno',
    body: 'Ciao! {{property_name}} ti aspetta.',
    callToAction: 'Guarda le date',
  },
  source: null,
  basedOn: null,
  revision: 0,
  updatedAt: null,
  ...change,
});

export const comeback = template({
  key: 'comeback-discount',
  name: 'Ti rivogliamo qui',
  description: 'Uno sconto per chi non torna da tempo.',
  theme: 'offer',
  months: [],
  inputs: ['discount', 'offer_period'],
  audiences: ['lost', 'returning'],
  content: { subject: 'Uno sconto del {{discount}}', preheader: '', headline: 'Ci manchi', body: 'Per te {{discount}} nel periodo {{offer_period}}.', callToAction: 'Prenota' },
});

export const localEvent = template({
  key: 'local-event',
  name: 'Un evento vicino a te',
  theme: 'news',
  months: [],
  inputs: ['event_name', 'event_date'],
  audiences: ['returning', 'recent60'],
});

export const orgTemplate = template({
  key: 'org-7',
  id: '7',
  kind: 'org',
  name: 'Weekend benessere',
  theme: 'offer',
  months: [],
  source: 'ai',
  revision: 3,
  updatedAt: '2026-12-01T10:00:00Z',
});
