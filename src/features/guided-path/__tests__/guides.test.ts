import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/i18n/locales/en.json';
import itLocale from '@/i18n/locales/it.json';
import { GUIDES, guideOf, guideOfActivity, withGuide, type GuideKey } from '../guides';

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path);
  return path.endsWith('.tsx') ? [readFileSync(path, 'utf8')] : [];
});

describe('GUIDES', () => {
  const markers = new Set(sources('src').flatMap((text) =>
    [...text.matchAll(/data-guide=(?:"([^"]+)"|\{[^}]*?'([^']+)'[^}]*\})/g)].flatMap((match) => (match[1] ?? match[2]).split(' '))));

  it.each(Object.keys(GUIDES) as GuideKey[])('%s has its words in both languages and a place in the pages', (key) => {
    for (const texts of [itLocale, en]) {
      expect(texts.guidedPath.step[key].title).toBeTruthy();
      expect(texts.guidedPath.step[key].body).toBeTruthy();
    }
    const guide = GUIDES[key];
    if ('dialog' in guide) return;
    for (const marker of guide.marker.split(' ')) expect(markers).toContain(marker);
  });

  it('reads only the guides it knows', () => {
    expect(guideOf('receipt')).toBe('receipt');
    expect(guideOf('toString')).toBeNull();
    expect(guideOf(null)).toBeNull();
  });

  it('adds the guide to an address without losing what it says', () => {
    expect(withGuide('/a?tab=alloggiati&upload=1', 'receipt')).toBe('/a?tab=alloggiati&upload=1&guide=receipt');
    expect(withGuide('/a#x', 'reply')).toBe('/a?guide=reply#x');
    expect(withGuide('/a', undefined)).toBe('/a');
  });

  it('tells a receipt to upload from a communication that was never made', () => {
    const base = { action: 'UploadAlloggiatiProof', entityType: 'Booking' };
    expect(guideOfActivity({ ...base, activityType: 'ReceiptToRetrieve' })).toBe('receipt');
    expect(guideOfActivity({ ...base, activityType: 'AlloggiatiDeadline', reason: 'deadline_overdue' })).toBe('alloggiati');
    expect(guideOfActivity({ ...base, activityType: 'AlloggiatiDeadline', reason: 'credentials_refused' })).toBe('alloggiatiFix');
  });

  it('tells a send to check from one to make', () => {
    expect(guideOfActivity({ action: 'ReviewBooking', activityType: 'ReceiptToCheck', entityType: 'Booking' })).toBe('receiptCheck');
    expect(guideOfActivity({ action: 'CheckIstat', activityType: 'IstatToCheck', entityType: 'PropertyPeriod:2026-11' })).toBe('istatCheck');
  });
});
