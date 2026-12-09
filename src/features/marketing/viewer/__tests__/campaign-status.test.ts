import { describe, expect, it } from 'vitest';
import type { Campaign } from '@/types/campaign.types';
import { plainTextOf } from '../campaign-text';
import { errorKeyOf, groupByMonth, matchesFilter, mayDelete, outcomeOf } from '../campaign-status';
import { romeInputToUtc, romeInputValue, saturdayMorningInRome, tomorrowMorningInRome } from '../rome-schedule';

const campaign = (extra: Partial<Campaign>): Campaign => ({
  id: 'c',
  propertyId: null,
  segmentId: 's',
  segmentName: 'Tutti',
  subject: 'Autunno',
  body: '',
  status: 'Draft',
  scheduledAt: null,
  sentAt: null,
  createdAt: '2026-11-02T10:00:00Z',
  sentCount: 0,
  errorCount: 0,
  unsubscribeCount: 0,
  isAiGenerated: false,
  ...extra,
});

describe('campaign status model', () => {
  it('never shows a sent campaign that delivered nothing as a success', () => {
    expect(outcomeOf(campaign({ status: 'Sent', sentCount: 0 }))).toBe('sentNone');
    expect(outcomeOf(campaign({ status: 'Sent', sentCount: 3 }))).toBe('sent');
    expect(outcomeOf(campaign({ status: 'Failed' }))).toBe('failed');
  });

  it('files failed and approved campaigns under the ones waiting for the host', () => {
    expect(matchesFilter(campaign({ status: 'Failed' }), 'waiting')).toBe(true);
    expect(matchesFilter(campaign({ status: 'Approved' }), 'waiting')).toBe(true);
    expect(matchesFilter(campaign({ status: 'Sending' }), 'scheduled')).toBe(true);
    expect(matchesFilter(campaign({ status: 'Sent' }), 'drafts')).toBe(false);
  });

  it('groups by the month of the send, the schedule or the creation, newest first, on Rome time', () => {
    const months = groupByMonth([
      campaign({ id: 'a', createdAt: '2026-10-05T10:00:00Z' }),
      campaign({ id: 'b', sentAt: '2026-11-30T23:30:00Z' }),
      campaign({ id: 'c', scheduledAt: '2026-11-03T08:00:00Z' }),
    ]);
    expect(months.map((month) => [month.key, month.items.map((item) => item.id)])).toEqual([
      ['2026-12', ['b']],
      ['2026-11', ['c']],
      ['2026-10', ['a']],
    ]);
  });

  it('offers deleting only where the server allows it', () => {
    expect(mayDelete(campaign({ status: 'Draft' }))).toBe(true);
    expect(mayDelete(campaign({ status: 'Failed', errorCount: 2 }))).toBe(false);
    expect(mayDelete(campaign({ status: 'Scheduled' }))).toBe(false);
  });

  it('translates only the failure codes it knows', () => {
    expect(errorKeyOf('campaign_no_recipients')).toBe('campaign_no_recipients');
    expect(errorKeyOf('something_new')).toBe('other');
  });
});

describe('schedule on Rome time', () => {
  it('reads and writes the Rome wall clock whatever the browser zone', () => {
    expect(romeInputToUtc('2026-07-10T10:00')).toBe('2026-07-10T08:00:00.000Z');
    expect(romeInputToUtc('2026-12-10T10:00')).toBe('2026-12-10T09:00:00.000Z');
    expect(romeInputValue('2026-12-10T09:00:00Z')).toBe('2026-12-10T10:00');
  });

  it('offers tomorrow and the next Saturday at ten', () => {
    const thursday = new Date('2026-12-10T12:00:00Z');
    expect(tomorrowMorningInRome(thursday)).toBe('2026-12-11T10:00');
    expect(saturdayMorningInRome(thursday)).toBe('2026-12-12T10:00');
    expect(saturdayMorningInRome(new Date('2026-12-12T12:00:00Z'))).toBe('2026-12-19T10:00');
  });
});

describe('plain text of an older body', () => {
  it('gives back the paragraphs without the property link', () => {
    expect(plainTextOf('<p>Ciao</p><p>Ti aspettiamo</p><p><a href="https://x.test">Scopri la struttura</a></p>')).toBe('Ciao\n\nTi aspettiamo');
  });
});
