import { useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminServiceDisputeDetail } from '@/api/admin-service-disputes.api';
import { DeskLines, DeskMovements, DeskNotice, DeskPanel, DeskQuote, DeskSection } from '@/components/shared/desk/desk';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { MoneySplit } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { aiReadText, aiReasons } from '@/features/service-requests/guarantee/dispute-ai-text';
import { photosOf } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { DeskPhotos } from '@/features/service-requests/lib/request-photos';
import { checklistLabel } from '@/features/service-requests/lib/work-proof';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { deskMoment, requestCode } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { useAdminServiceDispute, useResolveAdminServiceDispute, useServiceDisputeAiSettings } from '@/queries/use-admin-service-disputes';
import { useAdminServicePayment } from '@/queries/use-admin-service-payments';
import type { ServiceDisputePhoto } from '@/types/service-dispute';
import { SupplierAuditHistory } from '../components/supplier-audit-dialog';
import { ErrorRow, LoadingRows } from '../components/admin-list-parts';
import { aiProposalText, disputeReasonText, holdText } from '../lib/service-dispute-text';
import { stripePaymentUrl } from '../service-payments/paths';
import { paymentMovements, paymentParts } from '../service-payments/payment-story';
import { DisputePills } from './dispute-pills';
import { disputePayer, disputePlace, staffDisputeStateOf } from './dispute-state';
import { useDisputeDecision } from './use-dispute-decision';

const key = 'admin.serviceDisputes';

const titleOf = (dispute: { serviceName?: string | null } | undefined, t: (key: string, options?: Record<string, unknown>) => string) =>
  dispute?.serviceName ? t(`${key}.detail.titleWith`, { service: dispute.serviceName }) : t(`${key}.detail.title`);

export function ServiceDisputeDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  return <>{titleOf(useAdminServiceDispute(id).data, t)}</>;
}

export function ServiceDisputeDrawerContent({ id, close }: DetailContentProps) {
  const { t } = useTranslation();
  const detail = useAdminServiceDispute(id);
  if (detail.data) return <Loaded key={`${id}-${detail.data.status}`} dispute={detail.data} close={close} />;
  return (
    <DeskPanel kicker={t(`${key}.detail.title`)} title={t(`${key}.detail.title`)} close={close}>
      {detail.isPending ? <LoadingRows /> : <ErrorRow error={detail.error} message={t(`${key}.loadError`)} onRetry={() => void detail.refetch()} />}
    </DeskPanel>
  );
}

function More({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="text-sm" onToggle={(event) => setOpen(event.currentTarget.open)} data-testid={testId}>
      <summary className="inline-flex min-h-9 cursor-pointer items-center text-[13px] font-semibold underline underline-offset-4">{title}</summary>
      {open ? <div className="space-y-2 pt-1">{children}</div> : null}
    </details>
  );
}

function Loaded({ dispute, close }: { dispute: AdminServiceDisputeDetail; close: () => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { flags } = useFeatureFlags();
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const withEvidence = isFeatureEnabled(flags, 'serviceDisputeEvidence');
  const threshold = useServiceDisputeAiSettings(withAi).data?.confidenceThresholdPercent ?? null;
  const resolve = useResolveAdminServiceDispute(dispute.id);
  const payment = useAdminServicePayment(dispute.paymentId).data;
  const decision = useDisputeDecision(dispute, { busy: resolve.isPending, withAi, onResolve: (body) => resolve.mutate(body) });

  const money = (cents: number) => exactMoney(cents, language, dispute.currency);
  const when = (iso: string) => deskMoment(iso, language);
  const state = staffDisputeStateOf(dispute);
  const deciding = state === 'AwaitingDecision';
  const confirming = deciding && decision.confirming;
  const payer = disputePayer(dispute, t);
  const service = titleOf(dispute, t);
  const refund = dispute.decidedRefundCents ?? dispute.refundedCents;
  const rest = Math.max(0, dispute.netCents - refund);
  const guarantee = dispute.amountCents - dispute.netCents;
  const paidOut = Boolean(payment?.payment.stripeTransferId);

  const notice = (() => {
    if (confirming) {
      return {
        tone: 'warning' as const,
        title: t(`${key}.resolve.confirm.title`),
        body: decision.refundCents > 0
          ? t(decision.supplierCents > 0 ? `${key}.notice.confirm.partial` : `${key}.notice.confirm.full`, { payer, refund: money(decision.refundCents), supplier: dispute.supplierName, rest: money(decision.supplierCents) })
          : t(`${key}.notice.confirm.none`, { supplier: dispute.supplierName, rest: money(decision.supplierCents) }),
      };
    }
    switch (state) {
      case 'AwaitingSupplier':
        return { tone: 'neutral' as const, title: t(`${key}.notice.wait.title`), body: t(`${key}.notice.wait.body`, { when: when(dispute.supplierReplyDueAt) }), then: t(`${key}.notice.wait.then`) };
      case 'AwaitingDecision':
        return {
          tone: 'warning' as const,
          title: dispute.decisionDueAt ? t(`${key}.notice.decide.title`, { when: when(dispute.decisionDueAt) }) : t(`${key}.status.AwaitingDecision`),
          body: dispute.autoRefundAt ? t(`${key}.notice.decide.body`, { when: when(dispute.autoRefundAt), amount: money(dispute.refundableCents) }) : null,
        };
      case 'refunding':
        return { tone: 'info' as const, title: t(`${key}.notice.refunding.title`), body: t(rest > 0 ? `${key}.notice.refunding.body` : `${key}.notice.refunding.bodyFull`) };
      case 'ResolvedForCustomer':
        if (rest === 0) return { tone: 'success' as const, title: t(`${key}.notice.full.title`), body: t(guarantee > 0 ? `${key}.notice.full.body` : `${key}.notice.full.bodyNoGuarantee`, { refund: money(refund), guarantee: money(guarantee) }) };
        return paidOut
          ? { tone: 'success' as const, title: t(`${key}.notice.partial.title`), body: t(`${key}.notice.partial.body`, { refund: money(refund), rest: money(rest) }) }
          : { tone: 'info' as const, title: t(`${key}.notice.partialWaiting.title`), body: t(`${key}.notice.partialWaiting.body`, { refund: money(refund), rest: money(rest) }) };
      case 'ResolvedForSupplier':
        return paidOut
          ? { tone: 'success' as const, title: t(`${key}.notice.supplier.title`), body: t(`${key}.notice.supplier.body`, { rest: money(rest) }) }
          : { tone: 'info' as const, title: t(`${key}.notice.supplierWaiting.title`), body: t(`${key}.notice.supplierWaiting.body`, { rest: money(rest) }) };
      default:
        return { tone: 'neutral' as const, title: t(`${key}.notice.withdrawn.title`), body: t(`${key}.notice.withdrawn.body`) };
    }
  })();

  const tiles = (photos: ServiceDisputePhoto[]) => photos.map((photo, index) => ({ id: photo.id, url: photo.url, caption: t('requestDesk.photo', { index: index + 1 }) }));
  const proof = dispute.workProof;
  const items = proof?.checklist ?? [];
  const done = items.filter((item) => item.done).length;
  const listLine = items.length > 0 ? t(done === items.length ? 'requestDesk.listDone' : 'requestDesk.listPartly', { done, total: items.length }) : null;
  const sentLine = dispute.supplierRepliedAt ? `${t('requestDesk.sentAt', { when: when(dispute.supplierRepliedAt) })}.` : null;
  const ask = withEvidence && dispute.ask ? t(`requestDesk.supplier.asks.${dispute.ask}`) : null;
  const reason = disputeReasonText(dispute, t).replace(/\.$/, '');

  const customer = (
    <DeskSection title={t(`${key}.detail.customerText`)} testId="service-dispute-customer">
      {dispute.customerText?.trim() ? <DeskQuote>{dispute.customerText.trim()}</DeskQuote> : null}
      <p className="text-[13px] text-muted-foreground">{[`${reason}.`, ask].filter(Boolean).join(' ')}</p>
      {withEvidence ? <DeskPhotos photos={tiles(photosOf(dispute.photos, 'payer'))} title={t(`${key}.detail.customerPhotos`)} description={service} testId="service-dispute-customer-photos" /> : null}
    </DeskSection>
  );

  const redo = dispute.redoAnswer === 'accepted' || dispute.redoAnswer === 'declined' ? dispute.redoAnswer : 'none';
  const supplier = state === 'AwaitingSupplier' ? null : (
    <DeskSection title={t(`${key}.detail.supplierReply`)} testId="service-dispute-supplier">
      {dispute.supplierReply?.trim() ? <DeskQuote>{dispute.supplierReply.trim()}</DeskQuote> : dispute.supplierOffer === 'redo' ? null : <p className="text-sm text-muted-foreground">{t(`${key}.detail.noReply`)}</p>}
      {dispute.supplierOffer === 'redo' ? (
        <p className="text-sm" data-testid="service-dispute-offer">
          <b className="font-semibold">{t(`${key}.detail.offerRedo`)}</b> {t(`${key}.detail.redoAnswer.${redo}`, { when: dispute.redoAnsweredAt ? when(dispute.redoAnsweredAt) : '—' })}
        </p>
      ) : null}
      {sentLine || listLine ? <p className="text-[13px] text-muted-foreground" data-testid="service-dispute-proof">{[sentLine, listLine].filter(Boolean).join(' ')}</p> : null}
      <DeskPhotos
        photos={[
          ...(proof?.photos ?? []).map((photo) => ({ id: photo.id, url: photo.url, caption: t(photo.phase === 'Before' ? 'requestDesk.before' : 'requestDesk.after') })),
          ...(withEvidence ? tiles(photosOf(dispute.photos, 'supplier')) : []),
        ]}
        title={t(`${key}.detail.supplierPhotos`)}
        description={service}
        testId="service-dispute-supplier-photos"
      />
      {proof && (items.length > 0 || proof.completionNotes?.trim()) ? (
        <More title={t(`${key}.detail.fullProof`)} testId="service-dispute-proof-more">
          <DeskLines lines={items.map((item) => ({ label: checklistLabel(item, t), value: item.done ? (item.doneAt ? when(item.doneAt) : t(`${key}.proof.doneNoTime`)) : t('workProof.itemOpen') }))} testId="service-dispute-proof-list" />
          <p className="text-[13px] text-muted-foreground">
            {[proof.startedAt ? t(`${key}.proof.started`, { when: when(proof.startedAt) }) : null, proof.completedAt ? t(`${key}.proof.completed`, { when: when(proof.completedAt) }) : null].filter(Boolean).join(' · ')}
          </p>
          {proof.completionNotes?.trim() ? <DeskQuote note={t(`${key}.proof.notes`)}>{proof.completionNotes.trim()}</DeskQuote> : null}
        </More>
      ) : null}
    </DeskSection>
  );

  const ai = withAi ? dispute.ai : null;
  const reasons = ai ? aiReasons(ai, language) : [];
  const aiBlock = ai ? (
    <DeskSection title={t(`${key}.ai.title`)} testId="service-dispute-ai">
      <p className="text-sm">{[`${aiProposalText(ai, dispute, t, money)}.`, holdText(ai, threshold, t, when)].filter(Boolean).join(' ')}</p>
      {ai.humanReviewRequestedAt ? <p className="text-sm font-medium" data-testid="service-dispute-ai-review">{t(`${key}.ai.reviewRequested.${ai.humanReviewRequestedBy === 'supplier' ? 'supplier' : 'payer'}`, { when: when(ai.humanReviewRequestedAt) })}</p> : null}
      {ai.reviewDueAt && deciding ? <p className="text-sm">{t(ai.outcome ? `${key}.ai.reviewDue.thenAi` : `${key}.ai.reviewDue.thenRefund`, { when: when(ai.reviewDueAt) })}</p> : null}
      <More title={t(`${key}.ai.why`)} testId="service-dispute-ai-why">
        {reasons.length > 0 ? <ul className="list-disc space-y-1 ps-5" data-testid="service-dispute-ai-reasons">{reasons.map((text, index) => <li key={index} className="wrap-break-word">{text}</li>)}</ul> : null}
        <p className="text-muted-foreground">{aiReadText(ai, t)}</p>
      </More>
    </DeskSection>
  ) : null;

  const parts = payment ? paymentParts(payment.payment, t) : null;
  const split = parts ? <MoneySplit title={t('moneySplit.title', { amount: money(dispute.amountCents) })} totalLabel={t('moneySplit.total')} parts={parts} money={money} testId="service-dispute-split" /> : null;
  const movements = payment ? <DeskMovements title={t('desk.movements')} movements={paymentMovements(payment, t, language)} testId="service-dispute-movements" /> : null;
  const amounts = (
    <DeskSection title={t(`${key}.detail.amounts`)}>
      <DeskLines
        testId="service-dispute-facts"
        lines={[
          { label: t(`${key}.detail.paid`), value: money(dispute.amountCents) },
          { label: t(`${key}.detail.supplierPrice`), value: money(dispute.netCents) },
          { label: t(`${key}.detail.guarantee`), value: money(guarantee) },
          { label: t(`${key}.detail.refunded`), value: money(dispute.refundedCents) },
          { label: t(dispute.guaranteed ? `${key}.detail.refundableNoGuarantee` : `${key}.detail.refundable`), value: money(dispute.refundableCents) },
        ]}
      />
    </DeskSection>
  );
  const signed = dispute.resolvedAt ? t(dispute.resolvedByName ? `${key}.detail.decidedBy` : `${key}.detail.decidedAt`, { name: dispute.resolvedByName, when: when(dispute.resolvedAt) }) : null;
  const note = dispute.adminNote?.trim() ? (
    <DeskSection title={t(`${key}.detail.adminNote`)} testId="service-dispute-admin-note">
      <p className="whitespace-pre-wrap text-sm wrap-break-word">{[dispute.adminNote.trim(), signed].filter(Boolean).join(' ')}</p>
    </DeskSection>
  ) : null;
  const history = dispute.supplierOrgId ? (
    <More title={t('admin.suppliers.audit.title', { name: dispute.supplierName })} testId="service-dispute-supplier-history">
      <div className="max-h-60 overflow-y-auto"><SupplierAuditHistory orgId={dispute.supplierOrgId} /></div>
    </More>
  ) : null;

  const intent = payment?.payment.stripePaymentIntentId;
  const footer = deciding ? (
    decision.footer
  ) : state !== 'AwaitingSupplier' && intent ? (
    <Button asChild variant="outline" className="bg-card">
      <a href={stripePaymentUrl(intent)} target="_blank" rel="noreferrer" data-testid="service-dispute-stripe">
        <ExternalLink aria-hidden="true" className="size-4" />
        {t('admin.servicePayments.openStripe')}
      </a>
    </Button>
  ) : null;

  return (
    <DeskPanel
      kicker={t(`${key}.detail.kicker`, { code: requestCode(dispute.serviceRequestId) })}
      title={service}
      pill={<DisputePills dispute={dispute} withAi={withAi} />}
      sub={[dispute.supplierName, disputePlace(dispute, t), payer].filter(Boolean).join(' · ')}
      close={close}
      footer={footer}
      testId="service-dispute-panel"
    >
      <DeskNotice tone={notice.tone} title={notice.title} then={'then' in notice ? notice.then : undefined} testId={confirming ? 'service-dispute-confirm' : 'service-dispute-next'}>
        {notice.body}
      </DeskNotice>
      {confirming ? (
        decision.split(t('moneySplit.preview', { amount: money(dispute.amountCents) }))
      ) : deciding ? (
        <>
          {amounts}
          {customer}
          {supplier}
          {aiBlock}
          {decision.form}
          {decision.split(t(`${key}.resolve.withThis`))}
          {movements}
          {history}
        </>
      ) : (
        <>
          {split}
          {state === 'AwaitingSupplier' ? customer : null}
          {movements}
          {note}
          {state === 'AwaitingSupplier' ? null : <>{customer}{supplier}</>}
          {aiBlock}
          {history}
        </>
      )}
    </DeskPanel>
  );
}
