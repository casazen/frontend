import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { AdminServicePaymentDetail } from '@/api/admin-service-payments.api';
import { DeskLines, DeskMovements, DeskNotice, DeskPanel, DeskPill, DeskSection } from '@/components/shared/desk/desk';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { MoneySplit } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { deskMoment, requestCode } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import type { StatusTone } from '@/lib/status-dictionary';
import { useAdminServicePayment, useRefundAdminServicePayment } from '@/queries/use-admin-service-payments';
import { ErrorRow, LoadingRows } from '../components/admin-list-parts';
import { ConfirmAdminActionDialog } from '../components/confirm-admin-action-dialog';
import { ServiceRefundDialog } from '../components/service-refund-dialog';
import { refundableCents } from '../lib/service-payment';
import { STAFF_SUPPLIERS_PATH, stripePaymentUrl } from './paths';
import { PAYMENT_TONES, paymentStateOf } from './payment-state';
import { paymentMovements, paymentParts, serviceNameOf } from './payment-story';

const key = 'admin.servicePayments';
const NOTICE_TONES: Partial<Record<ReturnType<typeof paymentStateOf>, StatusTone>> = { blocked: 'info', held: 'info' };

export function ServicePaymentDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data } = useAdminServicePayment(id);
  return <>{data ? t(`${key}.titleWith`, { service: serviceNameOf(data.payment, t) }) : t(`${key}.payment`)}</>;
}

export function ServicePaymentDrawerContent({ id, close }: DetailContentProps) {
  const { t } = useTranslation();
  const detail = useAdminServicePayment(id);
  if (detail.data) return <Loaded key={id} detail={detail.data} close={close} />;
  return (
    <DeskPanel kicker={t(`${key}.payment`)} title={t(`${key}.payment`)} close={close}>
      {detail.isPending ? <LoadingRows /> : <ErrorRow error={detail.error} message={t(`${key}.loadError`)} onRetry={() => void detail.refetch()} />}
    </DeskPanel>
  );
}

function Loaded({ detail, close }: { detail: AdminServicePaymentDetail; close: () => void }) {
  const { t, i18n } = useTranslation();
  const { payment, refunds } = detail;
  const retry = useRefundAdminServicePayment(payment.id);
  const [asking, setAsking] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const state = paymentStateOf(payment);
  const money = (cents: number) => exactMoney(cents, i18n.language, payment.currency);
  const failed = payment.refundFailed ? refunds[refunds.length - 1] : undefined;
  const amount = money(failed?.amountCents ?? payment.refundedCents);
  const parts = paymentParts(payment, t);
  const then = state === 'refundFailed' ? t(`${key}.notice.refundFailed.then`) : undefined;
  const body =
    state === 'transferWaiting' && payment.transferNextAttemptAt
      ? t(`${key}.notice.transferWaiting.bodyNext`, { when: deskMoment(payment.transferNextAttemptAt, i18n.language) })
      : t(`${key}.notice.${state}.body`, { amount, guarantee: money(payment.amountCents - payment.netCents) });
  const references = [
    { label: t(`${key}.refs.account`), value: payment.connectedAccountId },
    { label: t(`${key}.refs.group`), value: payment.transferGroup },
  ].filter((line) => line.value);

  const stripe = payment.stripePaymentIntentId ? (
    <Button asChild variant={state === 'cardDispute' ? 'default' : 'outline'} className={state === 'cardDispute' ? undefined : 'bg-card'}>
      <a href={stripePaymentUrl(payment.stripePaymentIntentId)} target="_blank" rel="noreferrer" data-testid="service-payment-stripe">
        <ExternalLink aria-hidden="true" className="size-4" />
        {t(`${key}.openStripe`)}
      </a>
    </Button>
  ) : null;

  return (
    <DeskPanel
      kicker={t(`${key}.kicker`, { code: requestCode(payment.serviceRequestId) })}
      title={t(`${key}.titleWith`, { service: serviceNameOf(payment, t) })}
      pill={<DeskPill tone={PAYMENT_TONES[state]} data-state={state} data-testid="service-payment-state">{t(`${key}.status.${state}`)}</DeskPill>}
      sub={[payment.supplierName, payment.propertyName, payment.payerName].filter(Boolean).join(' · ')}
      close={close}
      testId="service-payment-panel"
      footer={
        <>
          {state === 'transferWaiting' ? (
            <Button asChild variant="outline" className="bg-card">
              <Link to={`${STAFF_SUPPLIERS_PATH}?q=${encodeURIComponent(payment.supplierName)}`} data-testid="service-payment-supplier">{t(`${key}.openSupplier`)}</Link>
            </Button>
          ) : (
            stripe
          )}
          {!failed && refundableCents(detail) > 0 ? (
            <Button variant="outline" className="bg-card" onClick={() => setRefunding(true)} data-testid="service-payment-refund">
              {t(`${key}.refund.open`)}
            </Button>
          ) : null}
          {failed ? (
            <Button onClick={() => setAsking(true)} disabled={retry.isPending} data-testid="service-payment-retry">
              {t(`${key}.retry.open`)}
            </Button>
          ) : null}
        </>
      }
    >
      <DeskNotice tone={NOTICE_TONES[state] ?? PAYMENT_TONES[state]} title={t(`${key}.notice.${state}.title`, { amount })} then={then} testId="service-payment-next">
        {body}
      </DeskNotice>
      {parts ? <MoneySplit title={t('moneySplit.title', { amount: money(payment.amountCents) })} totalLabel={t('moneySplit.total')} parts={parts} money={money} testId="service-payment-split" /> : null}
      <DeskMovements title={t('desk.movements')} movements={paymentMovements(detail, t, i18n.language)} testId="service-payment-movements" />
      {references.length > 0 ? (
        <DeskSection title={t(`${key}.references`)}>
          <DeskLines lines={references.map((line) => ({ label: line.label, value: <span className="break-all font-mono text-[13px]">{line.value}</span> }))} />
        </DeskSection>
      ) : null}
      {refunding ? <ServiceRefundDialog detail={detail} onClose={() => setRefunding(false)} /> : null}
      {asking && failed ? (
        <ConfirmAdminActionDialog
          title={t(`${key}.retry.title`, { amount })}
          description={t(`${key}.retry.text`, { payer: payment.payerName ?? t(`${key}.customer`) })}
          confirmLabel={t(`${key}.retry.confirm`)}
          isPending={retry.isPending}
          onCancel={() => setAsking(false)}
          onConfirm={() =>
            retry.mutate(
              { amountCents: failed.amountCents, reason: t(`${key}.retry.reason`), keepCommission: payment.fundsModel === 'PlatformHeld' },
              { onSettled: () => setAsking(false) },
            )
          }
        />
      ) : null}
    </DeskPanel>
  );
}
