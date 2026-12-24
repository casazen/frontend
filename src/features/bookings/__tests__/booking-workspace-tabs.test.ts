import { describe, expect, it } from 'vitest';
import { workspaceTabOf } from '../lib/booking-workspace-tabs';

describe('workspaceTabOf', () => {
  it.each([
    [null, 'details'],
    ['guest', 'guests'],
    ['alloggiati', 'notes'],
    ['payment', 'payment'],
    ['messages', 'messages'],
    ['portal', 'details'],
    ['notes', 'notes'],
    ['history', 'history'],
    ['unknown', 'details'],
  ] as const)('workspaceTabOf_%s_OpensTheRightTab', (value, expected) => {
    expect(workspaceTabOf(value)).toBe(expected);
  });
});
