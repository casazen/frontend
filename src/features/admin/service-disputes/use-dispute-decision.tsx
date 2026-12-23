import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminServiceDisputeDetail, ResolveAdminServiceDispute } from '@/api/admin-service-disputes.api';
import { DeskSection } from '@/components/shared/desk/desk';
import { MoneySplit } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { parseEuros } from '@/features/supplier/services/lib/service-money';
import { exactMoney } from '@/lib/exact-money';
import { heldMoneyParts } from '@/lib/service-money-split';

const NOTE_MAX = 1000;
const key = 'admin.serviceDisputes.resolve';
const CHOICES = ['partial', 'full', 'none'] as const;
type Choice = (typeof CHOICES)[number];

export interface DisputeDecision {
  confirming: boolean;
  /** Who gets what with the decision being confirmed. */
  refundCents: number;
  supplierCents: number;
  form: ReactNode;
  split: (title: string) => ReactNode;
  footer: ReactNode;
}

/** The decision of the staff on a complaint: one of three choices, what each one gives to whom, and a second step before it is sent. */
export function useDisputeDecision(dispute: AdminServiceDisputeDetail, { busy, withAi, onResolve }: { busy: boolean; withAi: boolean; onResolve: (body: ResolveAdminServiceDispute) => void }): DisputeDecision {
  const { t, i18n } = useTranslation();
  const id = useId();
  const max = dispute.refundableCents;
  const ai = withAi ? dispute.ai : null;
  const proposed = ai?.outcome === 'for_customer' ? Math.min(ai.refundCents ?? 0, max) : null;
  const plain = (cents: number) => (cents / 100).toFixed(2).replace('.', i18n.language.startsWith('en') ? '.' : ',');
  const [choice, setChoice] = useState<Choice | null>(ai?.outcome === 'for_supplier' ? 'none' : proposed ? (proposed >= max ? 'full' : 'partial') : null);
  const [amount, setAmount] = useState(proposed && proposed < max ? plain(proposed) : '');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const money = (cents: number) => exactMoney(cents, i18n.language, dispute.currency);
  const typed = parseEuros(amount).cents;
  const amountProblem = choice !== 'partial' ? null : typed === null || typed < 1 ? 'invalid' : typed > max ? 'tooMuch' : null;
  const noteTooLong = note.trim().length > NOTE_MAX;
  const refundCents = choice === 'full' ? max : choice === 'partial' && !amountProblem ? (typed ?? 0) : 0;
  const supplierCents = Math.max(0, dispute.netCents - dispute.refundedCents - refundCents);
  const known = choice !== null && !amountProblem;
  const parts = known
    ? heldMoneyParts({ status: 'Released', amountCents: dispute.amountCents, guaranteeCents: dispute.amountCents - dispute.netCents, refundedCents: dispute.refundedCents + refundCents }, 'staff', t)
    : null;
  const split = (title: string) => (parts ? <MoneySplit title={title} totalLabel={t('moneySplit.total')} parts={parts} money={money} testId="service-dispute-preview" /> : null);

  const next = () => {
    setTried(true);
    if (known && !noteTooLong) setConfirming(true);
  };
  const send = () => {
    if (!known || busy) return;
    onResolve({ outcome: choice === 'none' ? 'for_supplier' : 'for_customer', refundCents: choice === 'none' ? null : refundCents, note: note.trim() || null });
  };

  const form = (
    <>
      <fieldset className="space-y-2.5 text-sm" data-testid="service-dispute-resolve">
        <legend className="mb-1.5 text-sm font-semibold">{t(`${key}.legend`)}</legend>
        {CHOICES.map((value) => (
          <div key={value} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
            <input
              id={`${id}-${value}`}
              type="radio"
              name={`${id}-choice`}
              checked={choice === value}
              onChange={() => setChoice(value)}
              aria-describedby={`${id}-${value}-hint`}
              className="mt-0.5 size-4.5 accent-primary"
              data-testid={`service-dispute-choice-${value}`}
            />
            <div className="min-w-0">
              <label htmlFor={`${id}-${value}`} className="font-medium">{t(`${key}.${value}.label`, { amount: money(max) })}</label>
              <p id={`${id}-${value}-hint`} className="text-[13px] text-muted-foreground">
                {t(value === 'full' && !dispute.guaranteed ? `${key}.full.hintNoGuarantee` : `${key}.${value}.hint`, { amount: money(Math.max(0, dispute.netCents - dispute.refundedCents)) })}
              </p>
              {value === 'partial' && choice === 'partial' ? (
                <div className="mt-1.5 space-y-1">
                  <label htmlFor={`${id}-amount`} className="block text-sm font-semibold">{t(`${key}.amountShort`, { currency: dispute.currency && dispute.currency.toUpperCase() !== 'EUR' ? dispute.currency.toUpperCase() : '€' })}</label>
                  <Input
                    id={`${id}-amount`}
                    inputMode="decimal"
                    value={amount}
                    aria-invalid={tried && amountProblem ? true : undefined}
                    aria-describedby={tried && amountProblem ? `${id}-amount-problem` : undefined}
                    onChange={(event) => setAmount(event.target.value)}
                    className="max-w-50 bg-card"
                    data-testid="service-dispute-amount"
                  />
                  {tried && amountProblem ? <p id={`${id}-amount-problem`} role="alert" className="text-danger-foreground">{t(`${key}.amountProblem.${amountProblem}`, { max: money(max) })}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        ))}
        {tried && choice === null ? <p role="alert" className="text-danger-foreground">{t(`${key}.outcomeRequired`)}</p> : null}
      </fieldset>
      <DeskSection title={<label htmlFor={`${id}-note`}>{t(`${key}.note`)}</label>}>
        <Textarea id={`${id}-note`} rows={3} maxLength={NOTE_MAX + 200} value={note} aria-describedby={`${id}-note-hint`} className="bg-card" onChange={(event) => setNote(event.target.value)} data-testid="service-dispute-note" />
        <p id={`${id}-note-hint`} className="text-xs text-muted-foreground">{t(`${key}.noteHint`)}</p>
        {tried && noteTooLong ? <p role="alert" className="text-sm text-danger-foreground">{t(`${key}.noteTooLong`)}</p> : null}
      </DeskSection>
    </>
  );

  const footer = confirming ? (
    <>
      <Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={() => setConfirming(false)} data-testid="service-dispute-confirm-back">
        {t(`${key}.confirm.back`)}
      </Button>
      <Button type="button" loading={busy} disabled={busy} onClick={send} data-testid="service-dispute-send">
        {choice === 'none' ? t(`${key}.confirm.none`) : t(`${key}.confirm.refund`, { amount: money(refundCents) })}
      </Button>
    </>
  ) : (
    <Button type="button" onClick={next} data-testid="service-dispute-review">{t(`${key}.next`)}</Button>
  );

  return { confirming: confirming && known, refundCents, supplierCents, form, split, footer };
}
