import { describe, expect, it } from 'vitest';
import type { MarketingCreative } from '@/api/marketing-studio.api';
import { caption, creativeOf, issuesOf, normalizeHashtag, paragraphsHtml, sameCreative } from '../channel-rules';

const creative = (change: Partial<MarketingCreative> = {}): MarketingCreative => ({
  headline: 'Vendemmia in Chianti',
  preheader: '',
  body: 'Tre notti tra i filari.',
  hashtags: ['Toscana', 'vendemmia'],
  callToAction: 'Prenota ora',
  mediaUrls: ['https://img.example/1.jpg'],
  html: null,
  ...change,
});

describe('channel rules', () => {
  it('builds the caption the networks receive: hook, text, closing and hashtags', () => {
    expect(caption(creative())).toBe('Vendemmia in Chianti\n\nTre notti tra i filari.\n\nPrenota ora\n\n#Toscana #vendemmia');
    expect(caption(creative({ headline: ' ', callToAction: '', hashtags: [] }))).toBe('Tre notti tra i filari.');
  });

  it('keeps letters, digits and underscores of a hashtag and drops the leading #', () => {
    expect(normalizeHashtag('  ##Città-d\'arte! ')).toBe('Cittàdarte');
    expect(normalizeHashtag('#estate_2027')).toBe('estate_2027');
  });

  it('asks Instagram for a photo and checks every chosen network', () => {
    expect(issuesOf('instagram', 'Post', creative({ mediaUrls: [] }))).toContain('photoRequired');
    expect(issuesOf('facebook', 'Post', creative({ mediaUrls: [] }))).toEqual([]);
    const many = creative({ hashtags: Array.from({ length: 12 }, (_, index) => `tag${index}`) });
    expect(issuesOf('instagram', 'Post', many)).toEqual([]);
    expect(issuesOf('instagram', 'Post', many, ['instagram', 'linkedin'])).toContain('tooManyHashtags');
    expect(issuesOf('linkedin', 'Post', creative({ body: 'x'.repeat(3001) }))).toContain('captionTooLong');
  });

  it('accepts an email whose body lives only in the visual layout', () => {
    expect(issuesOf('email', 'Oggetto', creative({ body: '', html: '<p>Ciao</p>', mediaUrls: [] }))).toEqual([]);
    expect(issuesOf('email', ' ', creative({ body: '', mediaUrls: [] }))).toEqual(['subjectRequired', 'bodyRequired']);
    expect(issuesOf('email', 'Oggetto', creative({ mediaUrls: ['a', 'b'] }))).toContain('tooManyPhotos');
  });

  it('turns plain text into escaped paragraphs', () => {
    expect(paragraphsHtml('Ciao <ospite>\nriga due\n\nSecondo & ultimo')).toBe('<p>Ciao &lt;ospite&gt;<br>riga due</p><p>Secondo &amp; ultimo</p>');
  });

  it('reads an asset without structured content as a plain body and compares creatives by value', () => {
    expect(creativeOf(null, 'Solo testo')).toMatchObject({ body: 'Solo testo', hashtags: [], mediaUrls: [], html: null });
    expect(sameCreative(creative(), { ...creative(), hashtags: ['Toscana', 'vendemmia'] })).toBe(true);
    expect(sameCreative(creative(), creative({ body: 'Altro' }))).toBe(false);
  });
});
