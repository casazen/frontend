import { describe, expect, it } from 'vitest';
import { axisTicks } from '../report-axis';

describe('axisTicks', () => {
  it('ends on a round number at or above the longest bar', () => {
    expect(axisTicks(36100)).toEqual([0, 10000, 20000, 30000, 40000]);
    expect(axisTicks(208)).toEqual([0, 50, 100, 150, 200, 250]);
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(2, true)).toEqual([0, 1, 2]);
    expect(axisTicks(12, true)).toEqual([0, 5, 10, 15]);
  });
});
