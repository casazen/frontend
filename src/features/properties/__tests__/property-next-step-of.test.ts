import { describe, expect, it } from 'vitest';
import { nextStepOf } from '../lib/property-sheet';

const active = { status: 'Active', cinStatus: 'Valid', photoCount: 3, canWrite: true } as const;

describe('property nextStepOf', () => {
  it.each([
    [{}, 'allInOrder'],
    [{ photoCount: 0 }, 'addPhotos'],
    [{ photoCount: 0, canWrite: false }, 'allInOrder'],
    [{ status: 'Suspended', photoCount: 0 }, 'suspended'],
    [{ status: 'Pending', cinStatus: 'Missing' }, 'completeActivation'],
    [{ status: 'Paused', cinStatus: 'Missing' }, 'reactivate'],
    [{ cinStatus: 'Missing', photoCount: 0 }, 'cinMissing'],
    [{ cinStatus: 'Invalid' }, 'cinInvalid'],
  ] as const)('nextStepOf_%j_Is_%s', (facts, kind) => {
    expect(nextStepOf({ ...active, ...facts })).toBe(kind);
  });

  it('does not ask Swiss hosts for an Italian CIN', () => {
    expect(nextStepOf({ ...active, country: 'CH', cinStatus: 'Missing' })).toBe('allInOrder');
    expect(nextStepOf({ ...active, country: 'CH', cinStatus: 'Invalid' })).toBe('allInOrder');
    expect(nextStepOf({ ...active, country: 'IT', cinStatus: 'Missing' })).toBe('cinMissing');
  });
});
