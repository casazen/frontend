import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { asCsv, asPdf, type Sheet } from '../simulator/documents';
import { demoScenario, simulate } from '../simulator/model';

describe('owner settlement simulation', () => {
  it('reconciles an Italian stay without charging the net cleaning fee twice', () => {
    const s = demoScenario('IT', 'A', 'Wifi');
    Object.assign(s.rules[0], { pm: 25 });
    Object.assign(s.stays[0], { stay: 500, cleaning: 90 });
    const result = simulate(s);
    expect(result.errors).toEqual([]);
    expect([result.gross, result.ota, result.cleaning, result.lines[0].base, result.pm, result.net]).toEqual([
      590, 107.97, 73.53, 408.5, 124.59, 283.91,
    ]);
  });
  it('aggregates the month before splitting VAT and honours an explicitly entered gross rate', () => {
    const s = demoScenario('CH', 'B', 'Wifi');
    Object.assign(s.rules[0], { pm: 25, basis: 'residual', otaGross: 17.3 });
    Object.assign(s.stays[0], { stay: 1000, cleaning: 0 });
    s.fixed = 60;
    const r = simulate(s);
    expect([r.ota, r.charges[0].base, r.charges[0].pmTaxable, r.pm, r.net]).toEqual([173, 827, 206.75, 223.5, 543.5]);
    s.rules[0].basis = 'gross';
    s.rules[0].pm = 20.675;
    expect(simulate(s).net).toBe(r.net);
  });
  it('blocks ambiguous, missing and invalid inputs and includes both date boundaries', () => {
    const s = demoScenario('IT', 'A', 'Wifi');
    s.rules[0].start = s.stays[0].departure;
    s.rules[0].end = s.stays[0].departure;
    expect(simulate(s).errors).toEqual([]);
    s.rules.push({ ...s.rules[0], id: 'R2' });
    expect(simulate(s).errors).toContain('overlap');
    s.rules = [];
    expect(simulate(s).errors).toContain('uncovered');
    s.stays[0].stay = NaN;
    expect(simulate(s).errors).toContain('invalid');
  });
  it('allocates additional items once per guest and night and preserves the owner balance', () => {
    const s = demoScenario('IT', 'A', 'Wifi');
    Object.assign(s.rules[0], {
      pm: 0,
      ota: 0,
      cleaning: 'owner',
      items: [
        {
          id: 'I1',
          name: 'Service',
          amount: 5,
          vat: 22,
          perNight: true,
          perGuest: true,
          owner: false,
          inFee: false,
          inWithholding: false,
        },
      ],
    });
    s.stays[0].guests = 2;
    const r = simulate(s);
    expect(r.errors).toEqual([]);
    expect([r.gross, r.extras, r.net, r.lines[0].items[0].taxable]).toEqual([620, 40, 580, 32.79]);
  });
  it('writes separate dossier pages and quotes spreadsheet formula text', async () => {
    const sheet: Sheet = { title: 'Rendiconto', context: 'DEMO · 2026-10 · EUR', rows: [['=2+2', '10,00']] };
    const blob = await asPdf([sheet, sheet], 'DEMO');
    expect((await PDFDocument.load(await blob.arrayBuffer())).getPageCount()).toBe(2);
    expect(await asCsv(sheet).text()).toContain('"\'=2+2"');
  });
});
