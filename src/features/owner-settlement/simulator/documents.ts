import type { TFunction } from 'i18next';
import type { Scenario, Result } from './model';

export const documentKinds = ['statement', 'invoice', 'receipt', 'slip', 'rules'] as const;
export type DocumentKind = (typeof documentKinds)[number];
export interface Sheet {
  title: string;
  context: string;
  rows: [string, string][];
}
export function sheets(s: Scenario, r: Result, locale: string, t: TFunction): Record<DocumentKind, Sheet> {
  const label = (key: string) => t('settlementStudio.' + key);
  const amount = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: s.currency }).format(n);
  const percent = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 5 }).format(n) + '%';
  const channel = (key: string) => t('ownerSettlement.channels.' + key);
  const context = [s.name, s.month, s.currency, label('demo')].join('  ·  ');
  const doc = (key: DocumentKind, rows: [string, string][]): Sheet => ({ title: label(key), context, rows });
  const summary: [string, string][] = [
    ['gross', r.gross],
    ['ota', -r.ota],
    ['cleaning', -r.cleaning],
    ['extras', -r.extras],
    ['pm', -r.pm],
    ['fixed', -r.fixed],
    ['withheld', -r.withheld],
    ['net', r.net],
  ].map(([k, v]) => [label(String(k)), amount(Number(v))]);
  const invoice: [string, string][] = [];
  let invoiceTotal = 0;
  const item = (name: string, net: number, gross: number) => {
    invoice.push([name, amount(gross)], [label('taxable') + ' / ' + label('vat'), amount(net) + ' / ' + amount(gross - net)]);
    invoiceTotal += gross;
  };
  for (const l of r.lines) if (l.fee) item(l.stay.id + ' · ' + label('pm'), l.feeTaxable, l.fee);
  for (const c of r.charges) {
    item(c.rule.id + ' · ' + label('ota'), c.otaTaxable, c.ota);
    item(c.rule.id + ' · ' + label('pm'), c.pmTaxable, c.pm);
  }
  if (r.fixed) item(s.fixedName, s.fixed, r.fixed);
  invoice.push([label('total'), amount(invoiceTotal)]);
  const receipt: [string, string][] = [];
  for (const l of r.lines) {
    const tag = l.stay.id + ' · ';
    const targets = l.rule.documents;
    const routed = [
      { key: 'stay', party: 'owner', amount: l.stay.stay },
      { key: 'cleanGross', party: targets.cleaning, amount: l.stay.cleaning },
      { key: 'extraGross', party: targets.extras, amount: l.stay.extras },
      { key: 'touristTax', party: targets.touristTax, amount: l.stay.touristTax },
      ...l.items.map((v) => ({ key: 'newItem', name: v.item.name, party: v.item.owner ? 'owner' : 'manager', amount: v.total })),
    ];
    if (targets.split)
      for (const v of routed) receipt.push([tag + ('name' in v ? String(v.name) : label(v.key)) + ' · ' + label(v.party), amount(v.amount)]);
    else
      for (const party of ['owner', 'manager', 'omitted']) {
        const total = routed.filter((v) => v.party === party).reduce((sum, v) => sum + v.amount, 0);
        if (total) receipt.push([tag + label(party), amount(total)]);
      }
    receipt.push([tag + label('commissionMemo') + ' · ' + label(targets.commissions), amount(l.ota)]);
    for (const v of l.items)
      receipt.push([tag + v.item.name + ' · ' + label('taxable') + ' / ' + label('vat'), amount(v.taxable) + ' / ' + amount(v.total - v.taxable)]);
    if (l.stay.supplierInvoice) receipt.push([label('supplierInvoice'), l.stay.supplierInvoice]);
  }
  for (const c of r.charges) receipt.push([c.rule.id + ' · ' + label('commissionMemo') + ' · ' + label(c.rule.documents.commissions), amount(c.ota)]);
  receipt.push([label('guestTotal'), amount(r.gross + r.tax)]);
  const rules: [string, string][] = [];
  for (const rule of s.rules) {
    rules.push(
      [rule.id, rule.channels.map(channel).join(', ')],
      [label('period'), rule.start + ' / ' + (rule.end || '…') + ' · ' + t('ownerSettlement.dateReference.' + rule.reference)],
      [label('pm') + ' / ' + label('vat'), percent(rule.pm) + ' / ' + percent(rule.pmVat)],
      [label('ota') + ' / ' + label('vat'), percent(rule.ota) + ' / ' + percent(rule.otaVat)],
      [label('otaGross'), rule.otaGross === null ? label('automatic') : percent(rule.otaGross)],
      [label('basis'), label(rule.monthly ? rule.basis : rule.withCleaning ? 'stayClean' : 'stayOnly')],
      [label('cleanGross'), label(rule.cleaning === 'net' ? 'managerNet' : rule.cleaning)],
      [label('mode'), label(rule.monthly ? 'monthly' : 'perStay')],
      [label('bearer'), label(rule.portalBearer)],
      [label('withholdAfterFee'), label(rule.withholdAfterFee ? 'yes' : 'no')],
      ...rule.items.map((v): [string, string] => [
        v.name,
        [
          amount(v.amount),
          percent(v.vat),
          label(v.owner ? 'owner' : 'manager'),
          label(v.perNight ? 'perNight' : 'perStay'),
          ...(v.perGuest ? [label('perGuest')] : []),
          ...(v.inFee ? [label('inFee')] : []),
          ...(v.inWithholding ? [label('inWithholding')] : []),
        ].join(' · '),
      ]),
      [label('excludeItem'), label(rule.excludeItem ? 'yes' : 'no')],
      [label('deduct'), label(rule.deduct ? 'yes' : 'no')],
      [label('stayVat'), percent(rule.stayVat)],
      ...(['cleaning', 'extras', 'touristTax', 'commissions'] as const).map((key): [string, string] => [
        label('target.' + key),
        label(rule.documents[key]),
      ]),
      [label('splitReceipt'), label(rule.documents.split ? 'yes' : 'no')],
      [label('cedolare'), label(rule.documents.cedolare ? 'yes' : 'no')],
    );
  }
  rules.push(
    [s.fixedName, amount(s.fixed) + ' + ' + percent(s.fixedVat)],
    [label('period'), s.fixedStart + ' / ' + (s.fixedEnd || '…')],
    [label('withheld'), percent(s.withholding)],
    [label('extraGross'), label(s.extrasOwner ? 'owner' : 'manager')],
  );
  if (s.note) rules.push([label('decision'), s.note]);
  const detail: [string, string][] = r.lines.map((l) => [
    l.stay.id + ' · ' + channel(l.stay.channel) + ' · ' + l.stay.departure,
    l.rule.id + ' · ' + label('basis') + ' ' + amount(l.base),
  ]);
  return {
    statement: doc('statement', [...summary, ...detail]),
    invoice: doc('invoice', invoice),
    receipt: doc('receipt', receipt),
    slip: doc('slip', [
      [label('balance'), amount(r.net)],
      [label('payable'), amount(Math.max(0, r.net))],
      [label('carry'), amount(Math.max(0, -r.net))],
    ]),
    rules: doc('rules', rules),
  };
}

export function asCsv(doc: Sheet): Blob {
  const cell = (value: string) => {
    const formula = /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value);
    const negativeAmount = /^-[\d.,\s]+(?:€|CHF|EUR)?$/.test(value);
    return '"' + (formula && !negativeAmount ? "'" : '') + value.replaceAll('"', '""') + '"';
  };
  return new Blob(['\uFEFF', [[doc.title, doc.context], ...doc.rows].map((row) => row.map(cell).join(';')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
}
export async function asPdf(sheets: Sheet[], demo: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.23, 0.24);
  const clean = (value: string) => value.normalize('NFC').replace(/[\u00a0\u202f]/g, ' ');
  const wrap = (s: string, width: number) => {
    const lines: string[] = [];
    let line = '';
    for (const c of clean(s)) {
      if (c === '\n') {
        lines.push(line);
        line = '';
        continue;
      }
      if (regular.widthOfTextAtSize(line + c, 10) > width) {
        const space = line.lastIndexOf(' ');
        lines.push(space > 0 ? line.slice(0, space) : line);
        line = space > 0 ? line.slice(space + 1) : '';
      }
      line += c;
    }
    lines.push(line);
    return lines;
  };
  for (const sheet of sheets) {
    const newPage = () => {
      const p = pdf.addPage([595, 842]);
      p.drawText('casazen', { x: 38, y: 790, size: 20, font: bold, color: ink });
      p.drawText(clean(demo), { x: 38, y: 765, size: 9, font: regular });
      p.drawText(clean(sheet.title), { x: 38, y: 730, size: 19, font: bold, color: ink });
      const header = wrap(sheet.context, 510);
      header.forEach((v, i) => p.drawText(v, { x: 38, y: 705 - i * 14, size: 10, font: regular }));
      p.drawText(String(pdf.getPageCount()), { x: 540, y: 25, size: 9, font: regular });
      return { p, y: 670 - header.length * 14 };
    };
    let { p, y } = newPage();
    for (const [left, right] of sheet.rows) {
      const a = wrap(left, 235),
        b = wrap(right, 265);
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (y < 55) ({ p, y } = newPage());
        p.drawText(a[i] ?? '', { x: 38, y, size: 10, font: regular, color: ink });
        p.drawText(b[i] ?? '', { x: 288, y, size: 10, font: regular, color: ink });
        y -= 14;
      }
      y -= 4;
      p.drawLine({ start: { x: 38, y }, end: { x: 557, y }, thickness: 0.45, color: rgb(0.83, 0.86, 0.86) });
      y -= 14;
    }
  }
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
}
