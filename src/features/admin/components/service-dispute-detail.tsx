import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronDown, Circle, CircleCheck, Sparkles, Wrench } from 'lucide-react';
import type { AdminServicePaymentDetail } from '@/api/admin-service-payments.api';
import type { AdminServiceDisputeDetail } from '@/api/admin-service-disputes.api';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { Alert, type AlertVariant } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { aiReadText, aiReasons } from '@/features/service-requests/guarantee/dispute-ai-text';
import { photosOf } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { DisputePhotoGallery } from '@/features/service-requests/guarantee/dispute-photos';
import { InterventionPhotos } from '@/features/service-requests/interventions/intervention-parts';
import { attachedProof, attachedProofText, checklistLabel } from '@/features/service-requests/lib/work-proof';
import { exactMoney } from '@/lib/exact-money';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminServicePayment } from '@/queries/use-admin-service-payments';
import { cn } from '@/lib/utils';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import { decisionSplit, draftProblem, draftRefund, NOTE_MAX, type DisputeChoice, type DisputeDraft } from '../lib/service-dispute-decision';
import { aiProposalText, disputeReasonText, holdText } from '../lib/service-dispute-text';
import { failedRefund, paymentSplit } from '../lib/service-payment';
import { MoneySplitList, PaymentMovements } from './payment-money';
import { SupplierAuditHistory } from './supplier-audit-dialog';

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
  const money = (cents: number) => exactMoney(cents, i18n.language, dispute.currency);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language);
  const hold = holdText(ai, threshold, t, when);
  const reasons = aiReasons(ai, i18n.language);

  return (
    <PanelSection testId="service-dispute-ai" title={<span className="flex items-center gap-2"><Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary-text" />{t('admin.serviceDisputes.ai.title')}</span>}>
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
                <Button type="button" variant="ink" size="sm" onClick={onUse} data-testid="service-dispute-ai-use">
                  {t('admin.serviceDisputes.ai.use')}
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="sm" onClick={onOther} data-testid="service-dispute-ai-other">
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
    </PanelSection>
  );
}

const Quote = ({ text, testId }: { text: string; testId?: string }) => (
  <p className="whitespace-pre-wrap border-l-2 pl-3 [overflow-wrap:anywhere]" data-testid={testId}>{text}</p>
);

function WorkProof({ dispute }: { dispute: AdminServiceDisputeDetail }) {
  const { t, i18n } = useTranslation();
  const proof = dispute.workProof;
  const time = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (!proof) return null;
  const counts = attachedProof({ checklist: proof.checklist, workPhotos: proof.photos });
  const before = proof.photos.filter((photo) => photo.phase === 'Before');
  const after = proof.photos.filter((photo) => (photo.phase ?? 'After') === 'After');
  const request = { serviceName: dispute.serviceName, category: dispute.category ?? '' };

  return (
    <PanelSection title={t('workProof.title')} testId="service-dispute-proof">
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
    </PanelSection>
  );
}

const CHOICES: readonly DisputeChoice[] = ['partial', 'total', 'none'];

interface DisputeDetailProps {
  dispute: AdminServiceDisputeDetail;
  withEvidence: boolean;
  withAi: boolean;
  threshold: number | null;
  draft: DisputeDraft;
  onDraft: (draft: DisputeDraft) => void;
  tried: boolean;
  confirming: boolean;
  onUseProposal: () => void;
  onOther: () => void;
}

export function ServiceDisputeDetail({ dispute, withEvidence, withAi, threshold, draft, onDraft, tried, confirming, onUseProposal, onOther }: DisputeDetailProps) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => exactMoney(cents, i18n.language, dispute.currency);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language);
  const [historyOpen, setHistoryOpen] = useState(false);
  const canDecide = dispute.status === 'AwaitingDecision';
  const payment = useAdminServicePayment(dispute.paymentId);
  const redoAnswer = dispute.redoAnswer === 'accepted' || dispute.redoAnswer === 'declined' ? dispute.redoAnswer : null;
  const ai = withAi ? dispute.ai : null;
  const request = { serviceName: dispute.serviceName, category: dispute.category ?? '' };
  const requestStatus = dispute.requestStatus ? getServiceRequestStatusLabel(dispute.requestStatus, t) : null;

  if (confirming) {
    const split = decisionSplit(dispute, draftRefund(draft, dispute.refundableCents) ?? 0);
    const refund = draftRefund(draft, dispute.refundableCents) ?? 0;
    return (
      <div className="space-y-4 text-sm" data-testid="service-dispute-confirm">
        <Alert variant="warning" title={t('admin.serviceDisputes.resolve.confirm.title')}>
          {t(refund > 0 ? 'admin.serviceDisputes.resolve.confirm.for_customer' : 'admin.serviceDisputes.resolve.confirm.for_supplier', {
            payer: dispute.payerName?.trim() || t('admin.serviceDisputes.resolve.confirm.payer'), supplier: dispute.supplierName, amount: money(refund), rest: money(split.supplier),
          })}
        </Alert>
        <PanelSection title={t('admin.serviceDisputes.detail.whatHappens', { amount: money(split.paid) })}>
          <MoneySplitList split={split} currency={dispute.currency} held={false} testId="service-dispute-preview" />
        </PanelSection>
        {draft.note.trim() ? <PanelSection title={t('admin.serviceDisputes.detail.adminNote')}><Quote text={draft.note.trim()} /></PanelSection> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm" data-testid="service-dispute-detail" data-status={dispute.status}>
      <DisputeNotice dispute={dispute} payment={payment.data} />

      <PanelSection title={t('admin.serviceDisputes.detail.amounts')} testId="service-dispute-facts">
        <PanelFacts items={[
          [t('admin.serviceDisputes.detail.paid'), money(dispute.amountCents)],
          [t('admin.serviceDisputes.detail.supplierPrice'), money(dispute.netCents)],
          [t(`admin.serviceDisputes.detail.${dispute.guaranteed ? 'guarantee' : 'commission'}`), money(dispute.commissionCents)],
          [t('admin.serviceDisputes.detail.refunded'), money(dispute.refundedCents)],
          ...(canDecide || dispute.status === 'AwaitingSupplier' ? [[t(`admin.serviceDisputes.detail.${dispute.guaranteed ? 'refundableNoGuarantee' : 'refundable'}`), <strong key="refundable">{money(dispute.refundableCents)}</strong>] as const] : []),
          [t('admin.serviceDisputes.detail.openedAt'), when(dispute.openedAt)],
          ...(dispute.scheduledStartUtc ? [[t('admin.serviceDisputes.detail.appointment'), when(dispute.scheduledStartUtc)] as const] : []),
          ...(dispute.scheduledEndUtc ? [[t('admin.serviceDisputes.detail.serviceEnd'), when(dispute.scheduledEndUtc)] as const] : []),
          ...(dispute.decisionDueAt ? [[t('admin.serviceDisputes.detail.decisionDue'), when(dispute.decisionDueAt)] as const] : []),
        ]} />
        <p className="text-muted-foreground [overflow-wrap:anywhere]" data-testid="service-dispute-request">
          {t('admin.serviceDisputes.detail.request', { service: dispute.serviceName || t('admin.serviceDisputes.detail.title'), status: requestStatus ?? '—', id: dispute.serviceRequestId })}
        </p>
      </PanelSection>

      {payment.data ? (
        <>
          {canDecide ? null : <PanelSection title={t('admin.servicePayments.split.title', { amount: money(paymentSplit(payment.data.payment).paid) })}>
            <MoneySplitList split={paymentSplit(payment.data.payment)} currency={dispute.currency} held={['Held', 'Disputed', 'TransferFailed', 'NeedsReview'].includes(payment.data.payment.status)} testId="service-dispute-split" />
          </PanelSection>}
          <PanelSection title={t('admin.servicePayments.movements.title')}><PaymentMovements detail={payment.data} /></PanelSection>
        </>
      ) : payment.isError ? (
        <Alert variant="warning" action={<Button variant="outline" size="sm" onClick={() => void payment.refetch()}>{t('admin.servicePayments.retry')}</Button>}>{t('admin.servicePayments.detailError')}</Alert>
      ) : null}

      <PanelSection title={t('admin.serviceDisputes.detail.customerText')} testId="service-dispute-customer">
        <Quote text={dispute.customerText?.trim() || '—'} testId="service-dispute-customer-text" />
        <p className="text-muted-foreground">{t('admin.serviceDisputes.detail.reason')} {disputeReasonText(dispute, t)}</p>
        {withEvidence && dispute.ask ? <p className="text-muted-foreground" data-testid="service-dispute-ask">{t('admin.serviceDisputes.detail.asks', { ask: t(`serviceDispute.askText.${dispute.ask}`) })}</p> : null}
        {withEvidence ? <DisputePhotoGallery photos={photosOf(dispute.photos, 'payer')} title={t('admin.serviceDisputes.detail.customerPhotos')} request={request} testId="service-dispute-customer-photos" /> : null}
      </PanelSection>

      <PanelSection title={t('admin.serviceDisputes.detail.supplierReply')} testId="service-dispute-supplier">
        {dispute.supplierReply?.trim()
          ? <Quote text={dispute.supplierReply} testId="service-dispute-supplier-reply" />
          : <p className="text-muted-foreground" data-testid="service-dispute-supplier-reply">{dispute.status === 'AwaitingSupplier' ? t('admin.serviceDisputes.detail.supplierHasTime', { when: when(dispute.supplierReplyDueAt) }) : t('admin.serviceDisputes.detail.noReply')}</p>}
        {dispute.supplierRepliedAt ? <p className="text-muted-foreground">{t('admin.serviceDisputes.detail.repliedAt', { when: when(dispute.supplierRepliedAt) })}</p> : null}
        {dispute.supplierOffer === 'redo' ? (
          <div className="space-y-1" data-testid="service-dispute-offer">
            <p className="flex items-start gap-2 font-medium"><Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{t('admin.serviceDisputes.detail.offerRedo')}</p>
            <p className="text-muted-foreground" data-testid="service-dispute-redo-answer" data-answer={redoAnswer ?? 'none'}>
              {redoAnswer ? t(`admin.serviceDisputes.detail.redoAnswer.${redoAnswer}`, { when: dispute.redoAnsweredAt ? when(dispute.redoAnsweredAt) : '—' }) : t('admin.serviceDisputes.detail.redoAnswer.none')}
            </p>
          </div>
        ) : null}
        {withEvidence ? <DisputePhotoGallery photos={photosOf(dispute.photos, 'supplier')} title={t('admin.serviceDisputes.detail.supplierPhotos')} request={request} testId="service-dispute-supplier-photos" /> : null}
      </PanelSection>

      <WorkProof dispute={dispute} />
      {ai ? <AiProposal dispute={dispute} ai={ai} threshold={threshold} canDecide={canDecide} onUse={onUseProposal} onOther={onOther} /> : null}
      {canDecide ? <DecisionForm dispute={dispute} draft={draft} onDraft={onDraft} tried={tried} /> : null}
      {dispute.adminNote ? <PanelSection title={t('admin.serviceDisputes.detail.adminNote')} testId="service-dispute-admin-note"><Quote text={dispute.adminNote} /></PanelSection> : null}
      {dispute.resolvedAt ? <p className="text-muted-foreground" data-testid="service-dispute-decided-by">{t(`admin.serviceDisputes.detail.${dispute.resolvedByName ? 'decidedBy' : 'decidedAt'}`, { name: dispute.resolvedByName, when: when(dispute.resolvedAt) })}</p> : null}

      {dispute.supplierOrgId ? (
        <div className="rounded-lg border bg-card px-5">
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-semibold" aria-expanded={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>
            {t('admin.suppliers.audit.title', { name: dispute.supplierName })}
            <ChevronDown className={cn('size-4 shrink-0', historyOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {historyOpen ? <div className="max-h-60 overflow-y-auto py-3"><SupplierAuditHistory orgId={dispute.supplierOrgId} /></div> : null}
        </div>
      ) : null}
    </div>
  );
}

function DisputeNotice({ dispute, payment }: { dispute: AdminServiceDisputeDetail; payment: AdminServicePaymentDetail | undefined }) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => exactMoney(cents, i18n.language, dispute.currency);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const notice = (variant: AlertVariant, key: string, options?: Record<string, unknown>, more?: string | null) => (
    <Alert variant={variant} title={t(`admin.serviceDisputes.notice.${key}.title`, options)} data-testid="service-dispute-outcome" data-notice={key}>
      {t(`admin.serviceDisputes.notice.${key}.text`, options)}{more ? ` ${more}` : null}
    </Alert>
  );
  const split = payment ? paymentSplit(payment.payment) : null;

  switch (dispute.status) {
    case 'AwaitingSupplier':
      return notice('info', 'awaitingSupplier', { when: when(dispute.supplierReplyDueAt) });
    case 'AwaitingDecision':
      return dispute.decisionDueAt ? notice(dispute.overdue ? 'danger' : 'warning', dispute.overdue ? 'overdue' : 'decide', { when: when(dispute.decisionDueAt), amount: money(dispute.refundableCents) },
        dispute.autoRefundAt ? t('admin.serviceDisputes.notice.autoRefund', { when: when(dispute.autoRefundAt), amount: money(dispute.refundableCents) }) : null) : null;
    case 'ResolvedForCustomer': {
      const amount = money(dispute.decidedRefundCents ?? 0);
      if (!dispute.settled) return payment && failedRefund(payment.refunds) ? notice('danger', 'refundFailed', { amount }) : notice('info', 'refunding', { amount });
      if (split && split.supplier > 0) return notice('success', 'refundAndPayment', { amount, rest: money(split.supplier) });
      return split && split.casazen > 0 && payment?.payment.status !== 'Held' && payment?.payment.status !== 'TransferFailed'
        ? notice('success', 'fullRefund', { amount, kept: money(split.casazen) })
        : notice('success', 'refunded', { amount });
    }
    case 'ResolvedForSupplier':
      return split && split.supplier > 0 ? notice('success', 'supplierPaid', { rest: money(split.supplier) }) : notice('info', 'supplierNext');
    default:
      return notice('info', 'withdrawn');
  }
}

const CHOICE = 'flex min-h-8 cursor-pointer items-start gap-3 rounded-md py-1 pointer-coarse:min-h-11 max-md:min-h-11 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 [&>input]:mt-0.5 [&>input]:size-4 [&>input]:shrink-0 [&>input]:accent-(--ink-700)';

function DecisionForm({ dispute, draft, onDraft, tried }: Pick<DisputeDetailProps, 'dispute' | 'draft' | 'onDraft' | 'tried'>) {
  const { t, i18n } = useTranslation();
  const ids = useId();
  const money = (cents: number) => exactMoney(cents, i18n.language, dispute.currency);
  const max = money(dispute.refundableCents);
  const problem = tried ? draftProblem(draft, dispute.refundableCents) : null;
  const amountProblem = problem?.startsWith('amount.') ? problem.slice('amount.'.length) : null;
  const refund = draftRefund(draft, dispute.refundableCents);
  const label: Record<DisputeChoice, string> = { partial: t('admin.serviceDisputes.resolve.partial.label'), total: t('admin.serviceDisputes.resolve.total.label', { amount: max }), none: t('admin.serviceDisputes.resolve.none.label') };
  const hint: Record<DisputeChoice, string> = {
    partial: t('admin.serviceDisputes.resolve.partial.hint'),
    total: t(`admin.serviceDisputes.resolve.${dispute.guaranteed ? 'total.hintGuarantee' : 'total.hint'}`),
    none: t('admin.serviceDisputes.resolve.none.hint', { amount: money(decisionSplit(dispute, 0).supplier) }),
  };

  return (
    <PanelSection title={t('admin.serviceDisputes.resolve.legend')} testId="service-dispute-resolve">
      <fieldset className="space-y-2">
        <legend className="sr-only">{t('admin.serviceDisputes.resolve.legend')}</legend>
        {CHOICES.map((choice) => (
          <div key={choice}>
            <label className={CHOICE}>
              <input type="radio" name={`${ids}-choice`} value={choice} checked={draft.choice === choice} disabled={choice !== 'none' && dispute.refundableCents < 1}
                onChange={() => onDraft({ ...draft, choice })} data-testid={`service-dispute-outcome-${choice}`} />
              <span>
                <span className="font-semibold">{label[choice]}</span>
                <span className="block text-[13px] text-muted-foreground">{hint[choice]}</span>
              </span>
            </label>
            {choice === 'partial' && draft.choice === 'partial' ? (
              <div className="ml-7 mt-1 space-y-1">
                <label htmlFor={`${ids}-amount`} className="font-medium">{t('admin.serviceDisputes.resolve.amount', { currency: (dispute.currency ?? 'EUR').toUpperCase() })}</label>
                <Input id={`${ids}-amount`} inputMode="decimal" className="max-w-40" value={draft.amount} aria-describedby={`${ids}-hint`} aria-invalid={amountProblem ? true : undefined}
                  onChange={(event) => onDraft({ ...draft, amount: event.target.value })} data-testid="service-dispute-amount" />
                <p id={`${ids}-hint`} role={amountProblem ? 'alert' : undefined} className={amountProblem ? 'text-destructive' : 'text-xs text-muted-foreground'}>
                  {amountProblem ? t(`admin.serviceDisputes.resolve.amountProblem.${amountProblem}`, { max }) : t(`admin.serviceDisputes.resolve.${dispute.guaranteed ? 'amountHintGuarantee' : 'amountHint'}`, { max })}
                </p>
              </div>
            ) : null}
          </div>
        ))}
        {problem === 'choice' ? <p role="alert" className="text-destructive">{t('admin.serviceDisputes.resolve.outcomeRequired')}</p> : null}
      </fieldset>
      <div className="space-y-1">
        <label htmlFor={`${ids}-note`} className="font-medium">{t('admin.serviceDisputes.resolve.note')}</label>
        <Textarea id={`${ids}-note`} rows={3} maxLength={NOTE_MAX + 200} value={draft.note} aria-describedby={`${ids}-note-hint`} aria-invalid={problem === 'note' ? true : undefined}
          onChange={(event) => onDraft({ ...draft, note: event.target.value })} data-testid="service-dispute-note" />
        <p id={`${ids}-note-hint`} role={problem === 'note' ? 'alert' : undefined} className={problem === 'note' ? 'text-destructive' : 'text-xs text-muted-foreground'}>{t(`admin.serviceDisputes.resolve.${problem === 'note' ? 'noteTooLong' : 'noteHint'}`)}</p>
      </div>
      {refund !== null ? (
        <div className="space-y-1 border-t pt-3">
          <h4 className="font-semibold">{t('admin.serviceDisputes.resolve.preview')}</h4>
          <MoneySplitList split={decisionSplit(dispute, refund)} currency={dispute.currency} held={false} testId="service-dispute-preview" />
        </div>
      ) : null}
    </PanelSection>
  );
}
