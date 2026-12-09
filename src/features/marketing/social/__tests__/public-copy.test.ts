import { describe, expect, it } from 'vitest';
import type { GeneratedContent } from '@/api/marketing-studio.api';
import { publicCopy } from '../public-copy';

const label = (field: string) => `[${field}]`;

const asset = (overrides: Partial<GeneratedContent>): GeneratedContent => ({
  id: 'a1',
  subject: 'Titolo interno: autunno 2027',
  body: 'Vendemmia in villa',
  propertyId: 'p1',
  segmentId: null,
  channel: 'instagram',
  approvedAt: '2027-09-01T10:00:00Z',
  trackingUrl: 'https://api.example.org/api/marketing/visit/a1',
  publicUrl: 'https://example.org/villa?utm_source=casazen&utm_medium=instagram&utm_campaign=a1',
  createdAt: '2027-09-01T10:00:00Z',
  keywords: 'villa lucca',
  audience: 'Coppie dai 30 anni',
  budget: '200 euro',
  content: {
    headline: 'Ottobre tra le vigne',
    preheader: '',
    body: 'Vendemmia in villa',
    hashtags: ['Lucca'],
    callToAction: 'Prenota ora',
    mediaUrls: [],
    html: null,
  },
  ...overrides,
});

describe('public copy', () => {
  it('copies only the caption of an Instagram post, without the internal title or any link', () => {
    const text = publicCopy(asset({}), label);
    expect(text).toBe('Ottobre tra le vigne\n\nVendemmia in villa\n\nPrenota ora\n\n#Lucca');
    expect(text).not.toContain('Titolo interno');
    expect(text).not.toContain('http');
  });

  it('adds the public page, never the API address, to a Facebook or LinkedIn post', () => {
    for (const channel of ['facebook', 'linkedin'] as const) {
      const text = publicCopy(asset({ channel }), label);
      expect(text.endsWith('\n\nhttps://example.org/villa?utm_source=casazen&utm_medium=instagram&utm_campaign=a1')).toBe(true);
      expect(text).not.toContain('api.example.org');
    }
    expect(publicCopy(asset({ channel: 'facebook', publicUrl: null }), label)).not.toContain('http');
  });

  it('copies the fields of an advert as labelled lines, leaving out the internal title, audience and budget', () => {
    const text = publicCopy(asset({ channel: 'google-ads' }), label);
    expect(text.split('\n')).toEqual([
      '[headline]: Ottobre tra le vigne',
      '[text]: Vendemmia in villa',
      '[callToAction]: Prenota ora',
      '[keywords]: villa lucca',
      '[link]: https://example.org/villa?utm_source=casazen&utm_medium=instagram&utm_campaign=a1',
    ]);
    expect(text).not.toMatch(/Titolo interno|Coppie|200 euro|api\.example/);
  });

  it('uses the words being edited when given, and the stored text for an old content without a creative', () => {
    expect(publicCopy(asset({}), label, { ...asset({}).content!, headline: 'Nuovo', hashtags: [], callToAction: '' })).toBe('Nuovo\n\nVendemmia in villa');
    expect(publicCopy(asset({ content: null }), label)).toBe('Vendemmia in villa');
  });
});
