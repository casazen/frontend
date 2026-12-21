import { describe, expect, it } from 'vitest';
import { columns, exportCsv, previewCsv } from '../seo-evidence';

const header = columns.join(';');
const sample = 'google_ai_ctr;2026-10-01;2026-10-28;/pms-ai;1,25;Google;PMS;;;;;';
const zero = 'bing_citations;2026-10-01;2026-10-28;/pms-ai;0;Bing;PMS;;;;;';
const manual = 'manual;2026-10-01;2026-10-01;;;ChatGPT;PMS;"Quale PMS, per due case?";it;;unknown;generic';

describe('private evidence', () => {
  it('round trips localized numbers, missing citations and measured zero', () => {
    const rows = previewCsv([header,sample,zero,manual].join('\n'), []);
    expect(rows.map(r => r.value)).toEqual([1.25, 0, null]);
    expect(previewCsv(exportCsv(rows), [])).toEqual(rows);
    expect(() => previewCsv(header+'\n'+sample, rows)).toThrow('duplicate');
    expect(() => previewCsv(header+'\n'+sample.replace('10-01','10-22'), rows)).toThrow('duplicate');
  });
  it.each([sample.replace('/pms-ai','/app/private'),sample.replace('1,25','101'),sample.replace('10-01','02-31'),
    zero.replace(';0;', ';;'), manual.replace('Quale PMS','=CMD'), manual.replace(';generic',';other'), '"broken'])('rejects invalid rows %s', row => {
    expect(() => previewCsv(header+'\n'+row, [])).toThrow('row-2');
  });
});
