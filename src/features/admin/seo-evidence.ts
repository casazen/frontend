import { isStayDate } from '@/lib/stay-dates';
export const metrics = ['bing_citations', 'google_ai_clicks', 'google_ai_impressions', 'google_ai_ctr', 'assistant_visits', 'manual'] as const;
export type Metric = (typeof metrics)[number];
export const columns = ['metric', 'start', 'end', 'path', 'value', 'platform', 'topic', 'question', 'language', 'domain', 'correct', 'intent'];
export interface Evidence {
  metric: Metric; start: string; end: string; path: string; value: number | null; platform: string; topic: string;
  question: string; language: string; domain: string; correct: string; intent: string;
}
const day = (s: string) => /^20\d\d-\d\d-\d\d$/.test(s) && isStayDate(s);
const label = (s: string) => /^[\p{L}\d][\p{L}\d ._+-]{0,69}$/u.test(s);

export function evidence(fields: string[]): Evidence {
  const [metric, start, end, path, raw, platform, topic, question, language, domain, correct, intent] = fields.map(x => x.trim());
  if (fields.length !== columns.length || !metrics.some(m => m === metric) || !day(start) || !day(end) || end < start ||
    !label(platform) || !label(topic) || (path && !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*(?:\.html)?)?$/.test(path)) ||
    /^\/(?:app|s|checkin|login|invite|book)(?:\/|$)/.test(path) || path.length > 200) throw new Error('schema');
  const value = raw === '' ? null : Number(raw.replace(',', '.'));
  if (metric === 'manual') {
    if (start !== end || value !== null || !question || question.length > 280 || /[@\r\n]|^[=+-]|https?:/i.test(question) ||
      !/^[a-z]{2}(-[A-Z]{2})?$/.test(language) || !['yes','no','unknown'].includes(correct) ||
      !['brand','generic'].includes(intent) || (domain && !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(domain))) throw new Error('manual');
  } else if (!path || value === null || !/^\d+([.,]\d+)?$/.test(raw) || (metric === 'google_ai_ctr' ? value > 100 : !Number.isSafeInteger(value))
    || question || language || domain || correct || intent) throw new Error('aggregate');
  return { metric: metric as Metric, start, end, path, value, platform, topic, question, language, domain: domain.toLowerCase(), correct, intent };
}

function cells(line: string, delimiter: string) {
  const result: string[] = [];
  let field = '', quoted = false, closed = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted && char === '"' && line[i+1] === '"') { field += '"'; i++; }
    else if (char === '"' && quoted) { quoted = false; closed = true; }
    else if (char === delimiter && !quoted) { result.push(field); field = ''; closed = false; }
    else if (char === '"' && !field && !closed) quoted = true;
    else if (closed || (!quoted && char === '"')) throw new Error('quotes');
    else field += char;
  }
  if (quoted) throw new Error('quotes');
  return [...result, field];
}

export function previewCsv(input: string, existing: Evidence[]) {
  const lines = input.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const delimiter = lines[0].includes(';') ? ';' : ',';
  if (lines[0] !== columns.join(delimiter) || lines.length < 2 || existing.length + lines.length > 2001) throw new Error('schema');
  const result: Evidence[] = [];
  for (const [i, line] of lines.slice(1).entries()) {
    let row: Evidence;
    try { row = evidence(cells(line, delimiter)); } catch { throw new Error('row-' + (i+2)); }
    if ([...existing, ...result].some(r => r.metric === row.metric && r.platform.toLowerCase() === row.platform.toLowerCase()
      && r.end >= row.start && row.end >= r.start && (r.metric === 'manual'
        ? r.question.toLowerCase() === row.question.toLowerCase() && r.language === row.language
        : r.path === row.path && r.topic.toLowerCase() === row.topic.toLowerCase()))) throw new Error('duplicate-' + (i+2));
    result.push(row);
  }
  return result;
}

export function exportCsv(rows: Evidence[]) {
  return [columns.join(';'), ...rows.map(row => columns.map(key => {
    const value = row[key as keyof Evidence];
    return '"' + String(value ?? '').replaceAll('"','""') + '"';
  }).join(';'))].join('\r\n');
}
