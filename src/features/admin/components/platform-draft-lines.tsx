import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import type { PlatformDraft, PlatformDraftView } from '@/api/platform-issuance.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from '@/lib/money-format';
import { todayInRome } from '@/lib/stay-dates';
import { draftValues, type LineValues } from './platform-draft-values';

const amounts = ['quantity', 'unitPrice', 'vatRate'] as const;
const natures = ['N1', 'N2.1', 'N2.2', 'N3.1', 'N3.2', 'N3.3', 'N3.4', 'N3.5', 'N3.6', 'N4', 'N5', 'N6.1', 'N6.2', 'N6.3', 'N6.4', 'N6.5', 'N6.6', 'N6.7', 'N6.8', 'N6.9', 'N7'];

interface Props {
  view: PlatformDraftView;
  lines: LineValues[];
  errors: string[];
  checkNumbers: boolean;
  issuerRegime?: 'RF01' | 'RF19';
  onChange: (draft: PlatformDraft, lines: LineValues[]) => void;
}

export function DraftLines({ view, lines, errors, checkNumbers, onChange, issuerRegime }: Props) {
  const { t, i18n } = useTranslation();
  const { draft, currency, taxReviewReason, expectedTotal, fiscalNumber } = view;
  const flatRate = issuerRegime === 'RF19';
  const { parsed, problems } = draftValues(lines);
  const money = (value: number) => formatMoney(value, currency, i18n.language, t);
  function patch(index: number, patch: Partial<LineValues>) {
    onChange(draft, lines.map((row, i) => i === index ? { ...row, ...patch } : row));
  }
  function decimal(index: number, key: 'quantity' | 'unitPrice' | 'vatRate') {
    return (
      <Field key={key} label={t('admin.draft.' + key)} error={checkNumbers ? problems[index][key] : undefined}>
        <Input type="text" inputMode="decimal" autoComplete="off" maxLength={22}
          className="tabular-nums" readOnly={flatRate && key === 'vatRate'} value={lines[index][key]} onChange={(event) => {
            const value = event.target.value;
            patch(index, key === 'vatRate' && Number(value.replace(',', '.')) > 0 ? { vatRate: value, nature: '' } : { [key]: value });
          }} />
      </Field>
    );
  }
  return (
    <>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field label={t('admin.draft.date')} error={errors.includes('date_invalid') ? t('admin.draft.errors.date_invalid') : undefined}>
          <Input type="date" value={draft.date} max={todayInRome()} readOnly={!!fiscalNumber}
            onChange={(event) => onChange({ ...draft, date: event.target.value }, lines)} />
        </Field>
        {expectedTotal !== null && (
          <div className="rounded-xl bg-muted p-3 text-sm">
            <span className="block font-semibold tabular-nums">{t('admin.draft.expected', { total: money(expectedTotal) })}</span>
            {t(view.kind === 'credit' ? 'admin.draft.creditLimit' : 'admin.draft.expectedHint')}
          </div>
        )}
      </div>
      {taxReviewReason && (
        <Alert variant="warning" title={t('admin.billing.tax.' + taxReviewReason, { defaultValue: t('admin.billing.taxReview') })}>
          <Field label={t('admin.draft.taxNote')} hint={t('admin.draft.taxHint')} className="mt-2"
            error={errors.includes('tax_review') ? t('admin.draft.errors.tax_review') : undefined}>
            <Textarea value={draft.taxReviewNote} maxLength={1000} rows={2}
              onChange={(event) => onChange({ ...draft, taxReviewNote: event.target.value }, lines)} />
          </Field>
        </Alert>
      )}
      {lines.map((row, i) => (
        <fieldset key={i} className="min-w-0 space-y-3 rounded-xl border bg-card px-4 pt-3 pb-4">
          <legend className="sr-only">{t('admin.draft.line', { index: i + 1 })}</legend>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold tabular-nums">{t('admin.draft.line', { index: i + 1 })}
              {!problems[i].unitPrice && !problems[i].quantity && <> · {money(parsed[i].unitPrice * parsed[i].quantity)}</>}
            </span>
            {lines.length > 1 && (
              <Button variant="ghost" type="button" className="size-11 p-0" aria-label={t('admin.draft.remove', { index: i + 1 })}
                onClick={() => onChange(draft, lines.filter((_, n) => n !== i))}>
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            )}
          </div>
          <Field label={t('admin.draft.description')}>
            <Input type="text" value={row.description} maxLength={1000} autoComplete="off"
              onChange={(event) => patch(i, { description: event.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {amounts.map((key) => decimal(i, key))}
            {parsed[i].vatRate === 0 && (
              <Field label={t('admin.draft.nature')} className="sm:col-span-3"
                error={!row.nature && errors.includes('vat_nature') ? t('admin.draft.errors.vat_nature') : undefined}>
                <Select disabled={flatRate} value={row.nature} onChange={(event) => patch(i, { nature: event.target.value })}>
                  <option value="">{t('admin.draft.select')}</option>
                  {natures.map((value) => <option key={value} value={value}>{value}</option>)}
                </Select>
              </Field>
            )}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" disabled={lines.length >= 100}
          onClick={() => onChange(draft, [...lines, { description: '', quantity: '1', unitPrice: '', vatRate: flatRate ? '0' : '', nature: flatRate ? 'N2.2' : '' }])}>
          <Plus aria-hidden="true" className="size-4" /> {t('admin.draft.addLine')}
        </Button>
        {!issuerRegime && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={draft.stamp > 0}
            onChange={(event) => onChange({ ...draft, stamp: event.target.checked ? 2 : 0 }, lines)} />
          {t('admin.draft.applyStamp')}
        </label>}
      </div>
    </>
  );
}
