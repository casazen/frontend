import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Hourglass, Scale, Sparkles, Undo2, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminServiceDispute, AdminServiceDisputeStatus } from '@/api/admin-service-disputes.api';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { isFeatureEnabled } from '@/config/feature-flags';
import { centsToInput } from '@/features/supplier/services/lib/service-money';
import { exactMoney } from '@/lib/exact-money';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { requestCode } from '@/lib/desk-when';
import { useAdminServiceDispute, useResolveAdminServiceDispute } from '@/queries/use-admin-service-disputes';
import { useAdminServicePayment } from '@/queries/use-admin-service-payments';
import { draftBody, draftProblem, type DisputeDraft } from '../lib/service-dispute-decision';
import { disputePlace } from '../lib/service-dispute-text';
import { jobName } from '../lib/service-payment';
import { ServiceDisputeDetail } from './service-dispute-detail';
import { StripePaymentLink } from './service-payment-panel';

const STATUS_ICON: Record<AdminServiceDisputeStatus, LucideIcon> = {
  AwaitingSupplier: Hourglass,
  AwaitingDecision: Scale,
  ResolvedForCustomer: CheckCircle2,
  ResolvedForSupplier: CheckCircle2,
  Withdrawn: Undo2,
};

export function DisputeStatus({ dispute, withAi, short = false }: { dispute: AdminServiceDispute; withAi: boolean; short?: boolean }) {
  const { t } = useTranslation();
  const decided = dispute.status === 'ResolvedForCustomer' || dispute.status === 'ResolvedForSupplier';
  const byAi = withAi && dispute.ai?.decidedByAi === true && decided;
  const refunding = dispute.status === 'ResolvedForCustomer' && !dispute.settled;
  if (short && dispute.overdue) return <StatusPill tone="danger" icon={AlertTriangle}>{t('admin.serviceDisputes.overdue')}</StatusPill>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusPill tone={dispute.status === 'AwaitingDecision' ? 'warning' : refunding ? 'info' : decided ? 'success' : 'neutral'} icon={byAi ? Sparkles : (STATUS_ICON[dispute.status] ?? Hourglass)}>
        {t(byAi ? `admin.serviceDisputes.statusAi.${dispute.status}` : refunding ? 'admin.serviceDisputes.refunding' : `admin.serviceDisputes.status.${dispute.status}`)}
      </StatusPill>
      {dispute.overdue ? <StatusPill tone="danger" icon={AlertTriangle}>{t('admin.serviceDisputes.overdue')}</StatusPill> : null}
    </span>
  );
}

interface ServiceDisputePanelProps {
  id: string;
  withAi: boolean;
  threshold: number | null;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function ServiceDisputePanel({ id, withAi, threshold, onPrevious, onNext, onClose, onCloseAutoFocus }: ServiceDisputePanelProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const detail = useAdminServiceDispute(id);
  const resolve = useResolveAdminServiceDispute(id);
  const dispute = detail.data;
  const canDecide = dispute?.status === 'AwaitingDecision';
  const payment = useAdminServicePayment(dispute && !canDecide ? dispute.paymentId : null);
  const [draft, setDraft] = useState<DisputeDraft>({ choice: null, amount: '', note: '' });
  const [tried, setTried] = useState(false);
  const [step, setStep] = useState<'write' | 'confirm'>('write');
  const refundable = dispute?.refundableCents ?? 0;
  const body = canDecide ? draftBody(draft, refundable) : null;
  // The dispute can change under the draft (the AI or a colleague decided it, a refund went out): what is no longer valid is not confirmed.
  const confirming = step === 'confirm' && body !== null;

  const takeProposal = () => {
    const ai = dispute?.ai;
    if (!ai?.outcome) return;
    const refund = Math.min(ai.refundCents ?? 0, refundable);
    const next: DisputeDraft = ai.outcome === 'for_supplier'
      ? { ...draft, choice: 'none' }
      : refund > 0 && refund >= refundable
        ? { ...draft, choice: 'total' }
        : { ...draft, choice: 'partial', amount: refund > 0 ? centsToInput(refund, i18n.language.startsWith('en') ? '.' : ',') : '' };
    setDraft(next);
    setTried(true);
    if (draftProblem(next, refundable) === null) setStep('confirm');
  };

  const job = dispute ? jobName(dispute, t) : null;

  const footer = !dispute ? null : canDecide ? (
    confirming ? (
      <>
        <Button variant="outline" disabled={resolve.isPending} onClick={() => setStep('write')} data-testid="service-dispute-confirm-back">{t('admin.serviceDisputes.resolve.confirm.back')}</Button>
        <Button variant="ink" loading={resolve.isPending} disabled={resolve.isPending} onClick={() => resolve.mutate(body, { onSettled: () => setStep('write') })} data-testid="service-dispute-send">
          {body.refundCents
            ? t('admin.serviceDisputes.resolve.confirm.refund', { amount: exactMoney(body.refundCents, i18n.language, dispute.currency) })
            : t('admin.serviceDisputes.resolve.confirm.noRefund')}
        </Button>
      </>
    ) : (
      <Button variant="ink" onClick={() => { setTried(true); if (body) setStep('confirm'); }} data-testid="service-dispute-review">{t('admin.serviceDisputes.resolve.continue')}</Button>
    )
  ) : payment.data ? <StripePaymentLink payment={payment.data.payment} /> : null;

  return (
    <ListPanel
      open
      onOpenChange={(open) => !open && !resolve.isPending && onClose()}
      eyebrow={dispute ? t('admin.serviceDisputes.detail.eyebrow', { id: requestCode(dispute.serviceRequestId) }) : t('admin.serviceDisputes.detail.title')}
      title={job ? t('admin.serviceDisputes.detail.titleWith', { service: job }) : t('admin.serviceDisputes.detail.title')}
      description={dispute ? [dispute.supplierName, disputePlace(dispute, t), dispute.payerName].filter(Boolean).join(' · ') : ''}
      status={dispute ? <DisputeStatus dispute={dispute} withAi={withAi} /> : null}
      nav
      onPrevious={resolve.isPending ? undefined : onPrevious}
      onNext={resolve.isPending ? undefined : onNext}
      footer={footer}
      onCloseAutoFocus={onCloseAutoFocus}
      testId="service-dispute-dialog"
    >
      {detail.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : !dispute ? (
        <Alert variant="danger" action={<Button variant="outline" size="sm" onClick={() => void detail.refetch()}>{t('admin.serviceDisputes.retry')}</Button>}>{t('admin.serviceDisputes.loadError')}</Alert>
      ) : (
        <ServiceDisputeDetail
          dispute={dispute}
          withEvidence={isFeatureEnabled(flags, 'serviceDisputeEvidence')}
          withAi={withAi}
          threshold={threshold}
          draft={draft}
          onDraft={setDraft}
          tried={tried}
          confirming={confirming}
          onUseProposal={takeProposal}
          onOther={() => { setDraft((current) => ({ ...current, choice: null, amount: '' })); setTried(false); document.querySelector<HTMLElement>('[data-testid="service-dispute-outcome-partial"], [data-testid="service-dispute-outcome-none"]')?.focus(); }}
        />
      )}
    </ListPanel>
  );
}
