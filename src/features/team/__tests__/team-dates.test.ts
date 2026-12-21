import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { personRows } from '../people-rows';
import { lastAccessOf } from '../team-dates';
import type { OrgMember } from '@/types/org-team.types';

const member = (overrides: Partial<OrgMember> = {}): OrgMember => ({
  id: 'm1', userId: 'u1', email: 'marta@example.com', firstName: 'Marta', lastName: 'Test', role: 'Manager', status: 'Active',
  propertyScope: 'All', areas: [], createdAt: '2026-03-02T09:00:00Z', deactivatedAt: null, ...overrides,
});

describe('lastAccessOf', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });

  it('says «oggi» with the time in Rome on the same day', () => {
    expect(lastAccessOf('2026-12-19T07:51:00Z', 'it', new Date('2026-12-19T15:00:00Z'), i18n.t)).toBe('oggi 08:51');
  });

  it('says the day and the time on another day', () => {
    expect(lastAccessOf('2026-12-15T08:10:00Z', 'it', new Date('2026-12-19T15:00:00Z'), i18n.t)).toBe('15 dicembre 2026 alle 09:10');
  });
});

describe('personRows and the last access', () => {
  it('keeps the field only when the server sends it', () => {
    const [sent, missing] = personRows([member({ lastAccessAt: null }), member({ id: 'm2' })], [], undefined);
    expect(sent).toHaveProperty('lastAccessAt', null);
    expect(missing).not.toHaveProperty('lastAccessAt');
  });
});
