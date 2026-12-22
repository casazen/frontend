import { describe, expect, it } from 'vitest';
import { type Category, hostQuote, visitorQuote } from '../travel-math';

const guests = { nights: '3', people: '3', young: '1', local: '0', other: '0', paid: '0' };
const host = { nightly: '120', sold: '15', fixed: '500', variable: '20', first: '15', second: '3' };

describe('Ticino ordinary visitor tax in centimes', () => {
  it.each(Object.entries({ apartment: 1200, hotelHigh: 2700, hotel: 2520, hostel: 1860, camp: 1860, hut: 300, portal: 1200 }))(
    'charges the published rate for %s', (key, total) => {
      expect(visitorQuote(key as Category, guests)).toEqual({ taxable: 2, total, balance: total });
    });
  it('removes each distinct exclusion and subtracts only payments', () => {
    expect(visitorQuote('apartment', { ...guests, people: '5', local: '1', other: '1', paid: '3,25' }))
      .toEqual({ taxable: 2, total: 1200, balance: 875 });
    expect(visitorQuote('apartment', { ...guests, local: '2', paid: '2.00' }))
      .toEqual({ taxable: 0, total: 0, balance: -200 });
  });
  it.each([{ other: '3' }, { people: '1.5' }, { nights: '367' }, { young: '-1' }, { paid: '0.015' }, { local: '' }])(
    'rejects invalid groups %o', data => expect(visitorQuote('portal', { ...guests, ...data })).toBeNull());
});

describe('short rental comparison', () => {
  it('subtracts fixed and variable costs, then rounds each fee once', () => {
    expect(hostQuote(host)).toEqual({
      gross: 180000, costs: 80000, first: { commission: 27000, margin: 73000, breakEven: 7 },
      second: { commission: 5400, margin: 94600, breakEven: 6 },
    });
    expect(hostQuote({ ...host, sold: '1', nightly: '0,05', first: '10' })?.first.commission).toBe(1);
  });
  it('handles no occupied nights and unattainable break-even', () => {
    expect(hostQuote({ ...host, sold: '0', second: '100' })?.second)
      .toEqual({ commission: 0, margin: -50000, breakEven: undefined });
  });
  it.each([{ sold: '32' }, { sold: '3.5' }, { first: '100.01' }, { fixed: '-5' }, { variable: '' }, { nightly: '0' }])(
    'rejects bad inputs %o', data => expect(hostQuote({ ...host, ...data })).toBeNull());
});
