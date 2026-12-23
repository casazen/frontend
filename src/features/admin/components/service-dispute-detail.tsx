import { useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronDown, Circle, CircleCheck, Sparkles, Wrench } from 'lucide-react';
import type { AdminServiceDisputeDetail, AdminServiceDisputeOutcome } from '@/api/admin-service-disputes.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { aiReadText, aiReasons } from '@/features/service-requests/guarantee/dispute-ai-text';
import { photosOf } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { DisputePhotoGallery } from '@/features/service-requests/guarantee/dispute-photos';
import { InterventionPhotos } from '@/features/service-requests/interventions/intervention-parts';
import { attachedProof, attachedProofText, checklistLabel } from '@/features/service-requests/lib/work-proof';
import { centsToInput, formatMoney, parseEuros } from '@/features/supplier/services/lib/service-money';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { MoneySplit } from '@/components/shared/money-split';
import { heldMoneyParts } from '@/lib/service-money-split';
import { useAdminServicePayment } from '@/queries/use-admin-service-payments';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import { aiProposalText, disputeReasonText, holdText } from '../lib/service-dispute-text';
import { ServicePaymentMoney } from '../service-payments/service-payment-money';
import { SupplierAuditHistory } from './supplier-audit-dialog';

const NOTE_MAX = 1000;
const OUTCOMES: readonly AdminServiceDisputeOutcome[] = ['for_customer', 'for_supplier'];
export function ConfidenceMeter({ confidence, threshold }: { confidence: number; threshold: number | null }) {
  const { t } = useTranslation();
  const value = Math.max(0, Math.min(100, confidence));
  const below = threshold !== null && value < threshold;
  const label = threshold !== null ? t('admin.serviceDisputes.ai.meterLabel', { confidence: value, threshold }) : t('admin.serviceDisputes.ai.meterLabelPlain', { confidence: value });
  return (
    <span className="inline-flex items-center gap-2" data-testid="service-dispute-confidence">
      <span className="w-10 text-right font-semibold tabular-nums">{value}%</span>
      <span role="img" aria-label={label} className="relative block h-2 w-20 rounded-full bg-muted">
        <span className={cn('absolute inset-y-0 left-0 rounded-full', below ? 'bg-[color:var(--color-warning-foreground,#8a4b05)]' : 'bg-[color:var(--color-success-foreground,#166534)]')} style={{ width: `${value}%` }} />
        {threshold !== null ? <span className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${threshold}%` }} /> : null}
      </span>
    </span>
  );
}

export interface ResolvePreset {
  outcome: AdminServiceDisputeOutcome | null;
  refundCents: number | null;
  confirm: boolean;
  version: number;
}

interface AiProposalProps {
  dispute: AdminServiceDisputeDetail;
  ai: ServiceDisputeAi;
  threshold: number | null;
  canDecide: boolean;
  onUse: () => void;
  onOther: () => void;
}

function AiProposal({ dispute, ai, threshold, canDecide, onUse, onOther }: AiProposalProps) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => formatMoney(cents, i18n.language, dispute.currency);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language);
  const hold = holdText(ai, threshold, t, when);
  const reasons = aiReasons(ai, i18n.language);
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-3 rounded-xl p-4 ring-1 ring-inset ring-[color:var(--color-info-border,#b9cdf3)] bg-[color:var(--color-info-soft,#ecf2fd)]" data-testid="service-dispute-ai">
      <h3 id={titleId} className="flex items-center gap-2 text-base font-semibold">
        <Sparkles aria-hidden="true" className="size-4 shrink-0 text-[color:var(--color-info-foreground,#1f4fa8)]" />
        {t('admin.serviceDisputes.ai.title')}
      </h3>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-2">
          <p className="text-base font-semibold" data-testid="service-dispute-ai-proposal">
            {aiProposalText(ai, dispute, t, money)}
          </p>
          {ai.confidence !== null ? <ConfidenceMeter confidence={ai.confidence} threshold={threshold} /> : null}
          {hold ? (
            <p className="flex items-start gap-2" data-testid="service-dispute-ai-hold">
              {ai.hold && ai.hold !== 'none' ? <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[color:var(--color-warning-foreground,#8a4b05)]" /> : null}
              <span>{hold}</span>
            </p>
          ) : null}
          {ai.humanReviewRequestedAt ? (
            <p className="font-medium" data-testid="service-dispute-ai-review">
              {t(`admin.serviceDisputes.ai.reviewRequested.${ai.humanReviewRequestedBy === 'supplier' ? 'supplier' : 'payer'}`, { when: when(ai.humanReviewRequestedAt) })}
            </p>
          ) : null}
          {ai.reviewDueAt && dispute.status === 'AwaitingDecision' ? (
            <p data-testid="service-dispute-ai-review-due">
              {t(ai.outcome ? 'admin.serviceDisputes.ai.reviewDue.thenAi' : 'admin.serviceDisputes.ai.reviewDue.thenRefund', { when: when(ai.reviewDueAt) })}
            </p>
          ) : null}
          {canDecide ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {ai.outcome ? (
                <Button type="button" onClick={onUse} data-testid="service-dispute-ai-use">
                  {t('admin.serviceDisputes.ai.use')}
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={onOther} data-testid="service-dispute-ai-other">
                {t('admin.serviceDisputes.ai.other')}
              </Button>
            </div>
          ) : null}
        </div>
        <div className="min-w-0 space-y-2">
          {reasons.length > 0 ? (
            <>
              <h4 className="font-semibold">{t('admin.serviceDisputes.ai.why')}</h4>
              <ul className="list-disc space-y-1 pl-5" data-testid="service-dispute-ai-reasons">
                {reasons.map((reason, index) => (
                  <li key={`${index}-${reason}`} className="break-words">
                    {reason}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="text-muted-foreground" data-testid="service-dispute-ai-read">
            {aiReadText(ai, t)}
          </p>
        </div>
      </div>
    </section>
  );
}

function Words({ title, text, empty, testId }: { title: string; text: string | null; empty?: string; testId: string }) {
  return (
    <div className="space-y-1" data-testid={testId}>
      <h3 className="font-semibold">{title}</h3>
      <p className="whitespace-pre-wrap break-words text-muted-foreground">{text?.trim() ? text : (empty ?? '—')}</p>
    </div>
  );
}

function WorkProof({ dispute }: { dispute: AdminServiceDisputeDetail }) {
  const { t, i18n } = useTranslation();
  const proof = dispute.workProof;
  const time = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const titleId = useId();
  if (!proof) return null;
  const counts = attachedProof({ checklist: proof.checklist, workPhotos: proof.photos });
  const before = proof.photos.filter((photo) => photo.phase === 'Before');
  const after = proof.photos.filter((photo) => (photo.phase ?? 'After') === 'After');
  const request = { serviceName: dispute.serviceName, category: dispute.category ?? '' };

  return (
    <section aria-labelledby={titleId} className="min-w-0 space-y-3 rounded-xl border border-border p-4" data-testid="service-dispute-proof">
      <h3 id={titleId} className="text-base font-semibold">
        {t('workProof.title')}
      </h3>
      {counts ? <p className="font-medium">{attachedProofText(counts, t)}</p> : null}
      {proof.startedAt || proof.completedAt ? (
        <p className="text-muted-foreground">
          {[proof.startedAt ? t('admin.serviceDisputes.proof.started', { when: time(proof.startedAt) }) : null, proof.completedAt ? t('admin.serviceDisputes.proof.completed', { when: time(proof.completedAt) }) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
      {proof.checklist.length > 0 ? (
        <ul role="list" className="space-y-1.5" data-testid="service-dispute-proof-list">
          {proof.checklist.map((item) => (
            <li key={item.id} className="flex min-w-0 items-start gap-2" data-done={item.done}>
              {item.done ? <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success-foreground" /> : <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/50" />}
              <span className="min-w-0 break-words">
                {checklistLabel(item, t)}
                <span className="text-muted-foreground"> · {item.done && item.doneAt ? time(item.doneAt) : item.done ? t('admin.serviceDisputes.proof.doneNoTime') : t('workProof.itemOpen')}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {before.length > 0 ? (
        <div className="space-y-1">
          <h4 className="font-medium">{t('admin.serviceDisputes.proof.before')}</h4>
          <InterventionPhotos request={{ ...request, workPhotos: before }} label={t('admin.serviceDisputes.proof.before')} testId="service-dispute-proof-before" />
        </div>
      ) : null}
      {after.length > 0 ? (
        <div className="space-y-1">
          <h4 className="font-medium">{t('admin.serviceDisputes.proof.after')}</h4>
          <InterventionPhotos request={{ ...request, workPhotos: after }} label={t('admin.serviceDisputes.proof.after')} testId="service-dispute-proof-after" />
        </div>
      ) : null}
      {proof.completionNotes?.trim() ? (
        <div className="space-y-1">
          <h4 className="font-medium">{t('admin.serviceDisputes.proof.notes')}</h4>
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{proof.completionNotes}</p>
        </div>
      ) : null}
    </section>
  );
}

interface DisputeDetailProps {
  dispute: AdminServiceDisputeDetail;
  busy: boolean;
  withEvidence: boolean;
  withAi: boolean;
  threshold: number | null;
  onResolve: (body: { outcome: AdminServiceDisputeOutcome; refundCents: number | null; note: string | null }) => void;
}

export function ServiceDisputeDetail({ dispute, busy, withEvidence, withAi, threshold, onResolve }: DisputeDetailProps) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => formatMoney(cents, i18n.language, dispute.currency);
  const redoAnswer = dispute.redoAnswer === 'accepted' || dispute.redoAnswer === 'declined' ? dispute.redoAnswer : null;
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language);
  const paymentDetail = useAdminServicePayment(dispute.paymentId).data;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [preset, setPreset] = useState<ResolvePreset>({ outcome: null, refundCents: null, confirm: false, version: 0 });
  const form = useRef<HTMLDivElement>(null);
  const canDecide = dispute.status === 'AwaitingDecision';
  const ai = withAi ? dispute.ai : null;
  const request = { serviceName: dispute.serviceName, category: dispute.category ?? '' };
  const requestStatus = dispute.requestStatus ? getServiceRequestStatusLabel(dispute.requestStatus, t) : null;

  const prefill = (next: Omit<ResolvePreset, 'version'>) => {
    setPreset((current) => ({ ...next, version: current.version + 1 }));
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled)')?.focus());
  };

  return (
    <div className="space-y-5 text-sm" data-testid="service-dispute-detail" data-status={dispute.status}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-border p-4 sm:grid-cols-3 lg:grid-cols-4" data-testid="service-dispute-facts">
        <DetailFact label={t('admin.serviceDisputes.detail.paid')}>{money(dispute.amountCents)}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.supplierPrice')}>{money(dispute.netCents)}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.refundable')}>{money(dispute.refundableCents)}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.appointment')}>{dispute.scheduledStartUtc ? when(dispute.scheduledStartUtc) : '—'}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.serviceEnd')}>{dispute.scheduledEndUtc ? when(dispute.scheduledEndUtc) : '—'}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.openedAt')}>{when(dispute.openedAt)}</DetailFact>
        <DetailFact label={t('admin.serviceDisputes.detail.decisionDue')}>{dispute.decisionDueAt ? when(dispute.decisionDueAt) : '—'}</DetailFact>
        {dispute.refundedCents > 0 ? <DetailFact label={t('admin.serviceDisputes.detail.refunded')}>{money(dispute.refundedCents)}</DetailFact> : null}
      </dl>

      <p className="break-words text-muted-foreground" data-testid="service-dispute-request">
        {t('admin.serviceDisputes.detail.request', {
          service: dispute.serviceName || t('admin.serviceDisputes.detail.title'),
          status: requestStatus ?? '—',
          id: dispute.serviceRequestId,
        })}
      </p>

      {ai ? (
        <AiProposal
          dispute={dispute}
          ai={ai}
          threshold={threshold}
          canDecide={canDecide}
          onUse={() => prefill({ outcome: ai.outcome, refundCents: ai.outcome === 'for_customer' ? Math.min(ai.refundCents ?? 0, dispute.refundableCents) : null, confirm: true })}
          onOther={() => prefill({ outcome: null, refundCents: null, confirm: false })}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 space-y-4 rounded-xl border border-border p-4">
          <div className="space-y-2" data-testid="service-dispute-customer">
            <Words title={t('admin.serviceDisputes.detail.customerText')} text={dispute.customerText} testId="service-dispute-customer-text" />
            <p>
              <span className="font-medium">{t('admin.serviceDisputes.detail.reason')}</span> {disputeReasonText(dispute, t)}
            </p>
            {withEvidence && dispute.ask ? (
              <p data-testid="service-dispute-ask">{t('admin.serviceDisputes.detail.asks', { ask: t(`serviceDispute.askText.${dispute.ask}`) })}</p>
            ) : null}
            {withEvidence ? <DisputePhotoGallery photos={photosOf(dispute.photos, 'payer')} title={t('admin.serviceDisputes.detail.customerPhotos')} request={request} testId="service-dispute-customer-photos" /> : null}
          </div>
          <div className="space-y-2 border-t border-border pt-4" data-testid="service-dispute-supplier">
            <Words
              title={t('admin.serviceDisputes.detail.supplierReply')}
              text={dispute.supplierReply}
              empty={dispute.status === 'AwaitingSupplier' ? t('admin.serviceDisputes.detail.supplierHasTime', { when: when(dispute.supplierReplyDueAt) }) : t('admin.serviceDisputes.detail.noReply')}
              testId="service-dispute-supplier-reply"
            />
            {dispute.supplierOffer === 'redo' ? (
              <div className="space-y-1" data-testid="service-dispute-offer">
                <p className="flex items-start gap-2 font-medium">
                  <Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {t('admin.serviceDisputes.detail.offerRedo')}
                </p>
                <p className="text-muted-foreground" data-testid="service-dispute-redo-answer" data-answer={redoAnswer ?? 'none'}>
                  {redoAnswer
                    ? t(`admin.serviceDisputes.detail.redoAnswer.${redoAnswer}`, { when: dispute.redoAnsweredAt ? when(dispute.redoAnsweredAt) : '—' })
                    : t('admin.serviceDisputes.detail.redoAnswer.none')}
                </p>
              </div>
            ) : null}
            {dispute.supplierRepliedAt ? <p className="text-muted-foreground">{t('admin.serviceDisputes.detail.repliedAt', { when: when(dispute.supplierRepliedAt) })}</p> : null}
            {withEvidence ? <DisputePhotoGallery photos={photosOf(dispute.photos, 'supplier')} title={t('admin.serviceDisputes.detail.supplierPhotos')} request={request} testId="service-dispute-supplier-photos" /> : null}
          </div>
        </section>
        <WorkProof dispute={dispute} />
      </div>

      {dispute.adminNote ? <Words title={t('admin.serviceDisputes.detail.adminNote')} text={dispute.adminNote} testId="service-dispute-admin-note" /> : null}

      {dispute.supplierOrgId && (
        <div className="border-y">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-medium hover:underline"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            {t('admin.suppliers.audit.title', { name: dispute.supplierName })}
            <ChevronDown className={historyOpen ? 'size-4 rotate-180' : 'size-4'} aria-hidden />
          </button>
          {historyOpen && (
            <div className="max-h-60 overflow-y-auto py-3">
              <SupplierAuditHistory orgId={dispute.supplierOrgId} />
            </div>
          )}
        </div>
      )}

      {paymentDetail ? <ServicePaymentMoney detail={paymentDetail} /> : null}

      {canDecide ? (
        <div ref={form}>
          <ResolveForm key={`${dispute.id}-${preset.version}`} dispute={dispute} preset={preset} busy={busy} onResolve={onResolve} />
        </div>
      ) : dispute.status === 'ResolvedForCustomer' && dispute.decidedRefundCents ? (
        <p className="font-medium" data-testid="service-dispute-outcome">
          {t(dispute.settled ? 'admin.serviceDisputes.detail.refundDone' : 'admin.serviceDisputes.detail.refundPending', { amount: money(dispute.decidedRefundCents) })}
        </p>
      ) : null}
    </div>
  );
}

function DetailFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

interface ResolveFormProps {
  dispute: AdminServiceDisputeDetail;
  preset: ResolvePreset;
  busy: boolean;
  onResolve: DisputeDetailProps['onResolve'];
}

function ResolveForm({ dispute, preset, busy, onResolve }: ResolveFormProps) {
  const { t, i18n } = useTranslation();
  const amountId = useId();
  const amountHintId = useId();
  const noteId = useId();
  const separator = i18n.language.startsWith('en') ? '.' : ',';
  const [outcome, setOutcome] = useState<AdminServiceDisputeOutcome | null>(preset.outcome);
  const [amount, setAmount] = useState(centsToInput(preset.refundCents ?? dispute.refundableCents, separator));
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(preset.confirm && (preset.outcome === 'for_supplier' || (preset.outcome === 'for_customer' && (preset.refundCents ?? 0) >= 1)));
  const parsed = parseEuros(amount);
  const amountProblem =
    outcome !== 'for_customer'
      ? null
      : parsed.cents === null || parsed.cents < 1
        ? 'invalid'
        : parsed.cents > dispute.refundableCents
          ? 'tooMuch'
          : null;
  const trimmedNote = note.trim();
  const noteTooLong = trimmedNote.length > NOTE_MAX;
  const valid = outcome !== null && !amountProblem && !noteTooLong;
  const max = formatMoney(dispute.refundableCents, i18n.language, dispute.currency);

  const euros = (cents: number) => formatMoney(cents, i18n.language, dispute.currency);
  const given = outcome === 'for_customer' ? (parsed.cents ?? 0) : 0;
  const after = heldMoneyParts(
    { status: 'Released', amountCents: dispute.amountCents, guaranteeCents: dispute.amountCents - dispute.netCents, refundedCents: dispute.refundedCents + given },
    'staff',
    t,
  );

  const review = () => {
    setTried(true);
    if (valid) setConfirming(true);
  };

  const send = () => {
    if (!valid || outcome === null) return;
    onResolve({ outcome, refundCents: outcome === 'for_customer' ? parsed.cents : null, note: trimmedNote || null });
  };

  return (
    <section className="space-y-4 rounded-xl border border-border p-4" data-testid="service-dispute-resolve">
      <fieldset className="space-y-2" disabled={confirming}>
        <legend className="mb-1 text-base font-semibold">{t('admin.serviceDisputes.resolve.legend')}</legend>
        <div className="grid gap-2 md:grid-cols-2">
          {OUTCOMES.map((value) => (
            <label key={value} className="flex min-h-11 items-start gap-3 rounded-md border border-border p-3 has-[:checked]:border-primary">
              <input
                type="radio"
                name={`dispute-outcome-${dispute.id}`}
                value={value}
                checked={outcome === value}
                onChange={() => setOutcome(value)}
                className="mt-1"
                data-testid={`service-dispute-outcome-${value}`}
              />
              <span>
                <span className="font-medium">{t(`admin.serviceDisputes.resolve.${value}.label`)}</span>
                <span className="block text-muted-foreground">{t(`admin.serviceDisputes.resolve.${value}.hint`)}</span>
              </span>
            </label>
          ))}
        </div>
        {tried && outcome === null ? (
          <p role="alert" className="text-destructive">
            {t('admin.serviceDisputes.resolve.outcomeRequired')}
          </p>
        ) : null}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        {outcome === 'for_customer' ? (
          <div className="space-y-1">
            <label htmlFor={amountId} className="font-medium">
              {t('admin.serviceDisputes.resolve.amount', { currency: (dispute.currency ?? 'EUR').toUpperCase() })}
            </label>
            <Input
              id={amountId}
              inputMode="decimal"
              value={amount}
              disabled={confirming}
              aria-describedby={amountHintId}
              aria-invalid={tried && amountProblem ? true : undefined}
              onChange={(event) => setAmount(event.target.value)}
              className="max-w-40"
              data-testid="service-dispute-amount"
            />
            <p id={amountHintId} className="text-xs text-muted-foreground">
              {t(dispute.guaranteed && dispute.refundableCents + dispute.refundedCents <= dispute.netCents ? 'admin.serviceDisputes.resolve.amountHintGuarantee' : 'admin.serviceDisputes.resolve.amountHint', { max })}
            </p>
            {tried && amountProblem ? (
              <p role="alert" className="text-destructive">
                {t(`admin.serviceDisputes.resolve.amountProblem.${amountProblem}`, { max })}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="space-y-1">
          <label htmlFor={noteId} className="font-medium">
            {t('admin.serviceDisputes.resolve.note')}
          </label>
          <Textarea id={noteId} rows={3} maxLength={NOTE_MAX + 200} value={note} disabled={confirming} onChange={(event) => setNote(event.target.value)} data-testid="service-dispute-note" />
          <p className="text-xs text-muted-foreground">{t('admin.serviceDisputes.resolve.noteHint')}</p>
          {tried && noteTooLong ? (
            <p role="alert" className="text-destructive">
              {t('admin.serviceDisputes.resolve.noteTooLong')}
            </p>
          ) : null}
        </div>
      </div>

      {confirming && outcome !== null ? (
        <div className="space-y-3 rounded-md bg-[color:var(--color-warning-soft,#fef4e2)] p-3 ring-1 ring-inset ring-[color:var(--color-warning-border,#f5d49a)]" role="group" aria-labelledby={`${amountId}-confirm`} data-testid="service-dispute-confirm">
          <p id={`${amountId}-confirm`} className="font-semibold">
            {t('admin.serviceDisputes.resolve.confirm.title')}
          </p>
          <p>
            {outcome === 'for_customer' && parsed.cents !== null
              ? t('admin.serviceDisputes.resolve.confirm.for_customer', { amount: formatMoney(parsed.cents, i18n.language, dispute.currency), supplier: dispute.supplierName })
              : t('admin.serviceDisputes.resolve.confirm.for_supplier', { supplier: dispute.supplierName })}
          </p>
          {after ? <MoneySplit title={t('moneySplit.preview', { amount: euros(dispute.amountCents) })} totalLabel={t('moneySplit.total')} parts={after} money={euros} testId="service-dispute-preview" /> : null}
          <div className="flex flex-wrap gap-2">
            <Button onClick={send} loading={busy} disabled={busy} data-testid="service-dispute-send">
              {t('admin.serviceDisputes.resolve.confirm.yes')}
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy} data-testid="service-dispute-confirm-back">
              {t('admin.serviceDisputes.resolve.confirm.back')}
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={review} disabled={busy} data-testid="service-dispute-review">
          {t('admin.serviceDisputes.resolve.send')}
        </Button>
      )}
    </section>
  );
}
