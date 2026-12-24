import { describe, expect, it } from 'vitest';
import type { AlloggiatiSummaryDto, AlloggiatiWebStatus } from '@/types/alloggiati.types';
import { countViews, groupOf, matchesFilters, readView, sectionsOf } from '../alloggiati-list-model';

const row = (bookingId: string, status: AlloggiatiWebStatus, change: Partial<AlloggiatiSummaryDto> = {}): AlloggiatiSummaryDto => ({
  bookingId,
  guestName: 'Ospite Test',
  propertyName: 'Casa Test',
  checkInDate: '2026-12-18T00:00:00Z',
  status,
  dataComplete: true,
  isOverdue: false,
  hoursUntilDeadline: 10,
  deadlineAt: '2026-12-19T14:00:00Z',
  isShortStay: false,
  ...change,
});

describe('the list of the Alloggiati communications', () => {
  it('groupOf_EntrustedToTheChannelManager_IsNeverToldAsSent', () => {
    expect(groupOf(row('1', 'EntrustedToChannelManager'))).toBe('other');
    expect(countViews([row('1', 'EntrustedToChannelManager'), row('2', 'Sending')])).toEqual({ toSend: 0, rejected: 0, sent: 0, all: 2 });
  });

  it('countViews_CountsEveryState', () => {
    const rows = [row('1', 'DaInviare'), row('2', 'DaInviareManualmente'), row('3', 'Rifiutato'), row('4', 'ToVerify'), row('5', 'Inviato')];
    expect(countViews(rows)).toEqual({ toSend: 2, rejected: 2, sent: 1, all: 5 });
  });

  it('sectionsOf_GroupsWhatIsToSendByArrivalDay_AndPutsWhatIsToFixBeforeWhatIsSent', () => {
    const sections = sectionsOf([
      row('late', 'DaInviare', { deadlineAt: '2026-12-19T20:00:00Z' }),
      row('next', 'DaInviare', { checkInDate: '2026-12-20T00:00:00Z' }),
      row('soon', 'DaInviareManualmente'),
      row('sent', 'Inviato'),
      row('refused', 'Errore'),
    ]);
    expect(sections.days.map(({ day, rows }) => [day, rows.map((item) => item.bookingId)])).toEqual([['2026-12-18', ['soon', 'late']], ['2026-12-20', ['next']]]);
    expect(sections.others.map((item) => item.bookingId)).toEqual(['refused', 'sent']);
  });

  it('matchesFilters_NarrowsByPropertyAndArrivalDay', () => {
    const item = row('1', 'DaInviare');
    expect(matchesFilters(item, { property: '', from: '2026-12-18', to: '2026-12-18' })).toBe(true);
    expect(matchesFilters(item, { property: '', from: '2026-12-19', to: '' })).toBe(false);
    expect(matchesFilters(item, { property: 'Altra casa', from: '', to: '' })).toBe(false);
  });

  it('readView_UnknownState_ShowsEverything', () => {
    expect(readView('rejected')).toBe('rejected');
    expect(readView('x')).toBe('all');
    expect(readView(null)).toBe('all');
  });
});
