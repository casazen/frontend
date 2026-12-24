import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { confirmServiceRequestFinalAmount, createServiceRequestPaymentSession } from '@/api/service-requests.api';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useHostGuarantee } from '@/features/service-requests/guarantee/use-host-guarantee';
import { hostActionKind } from '@/features/service-requests/interventions/intervention-model';
import { requestMoney } from '@/features/service-requests/interventions/intervention-money';
import { PayInterventionDialog } from '@/features/service-requests/interventions/pay-intervention-dialog';
import { DeskPhotos } from '@/features/service-requests/lib/request-photos';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useIntervention, interventionDetailKey } from '@/queries/use-service-requests';
import type { ServicePaymentSession, ServiceRequest } from '@/types/service-request';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelFacts, PanelNote } from '../panel-parts';

export default function FinalAmountPanel({ item }: { item: WorkItem }) {
  const query = useIntervention(item.row.source?.todo?.serviceRequestId ?? '');
  return query.data
    ? <FinalAmount item={item} request={query.data} />
    : <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

function FinalAmount({ item, request }: { item: WorkItem; request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const { done } = usePanel();
  const action = usePanelAction();
  const guarantee = useHostGuarantee('short-rent', request, true);
  const [session, setSession] = useState<ServicePaymentSession | null>(null);
  const [current, setCurrent] = useState(request);

  const supplier = current.supplierName ?? '';
  const service = current.serviceName?.trim() || getServiceCategoryLabel(current.category, t);
  const money = (cents: number) => requestMoney(cents, current, i18n.language);
  const final = current.price?.finalAmountCents ?? current.price?.amountCents ?? null;
  const agreed = current.price?.quotedAmountCents ?? current.price?.estimatedAmountCents ?? null;
  const amount = final === null ? '' : money(final);
  const toConfirm = hostActionKind(current) === 'confirmFinalAmount';
  const paysHere = current.paymentMode !== undefined && current.paymentMode !== 'Manual';
  const photosOf = (phase: 'Before' | 'After') => (current.workPhotos ?? []).filter((photo) => (photo.phase ?? 'After') === phase);
  const contact = [current.supplierContact?.phone, current.supplierContact?.email].filter(Boolean).join(' · ');

  const submit = () => void action.run(async () => {
    let confirmed = current;
    if (toConfirm) {
      confirmed = await confirmServiceRequestFinalAmount(current.id);
      setCurrent(confirmed);
      client.setQueryData(interventionDetailKey(current.id), confirmed);
      void client.invalidateQueries({ queryKey: ['service-requests'] });
    }
    if (hostActionKind(confirmed) !== 'pay') {
      return { title: t('panels.finalAmount.confirmed', { amount }), body: t(hostActionKind(confirmed) === 'markPaid' ? 'panels.finalAmount.payOutside' : 'panels.finalAmount.confirmedBody', { name: supplier }) };
    }
    setSession(await createServiceRequestPaymentSession(current.id));
  }, { fallback: t(toConfirm ? 'panels.finalAmount.failed' : 'panels.finalAmount.payFailed') });

  return (
    <PanelFrame
      action={action}
      title={t('panels.finalAmount.title', { service })}
      subtitle={[item.row.property?.name ?? current.propertyName, supplier].filter(Boolean).join(' · ')}
      submitLabel={toConfirm ? t(paysHere ? 'panels.finalAmount.confirmAndPay' : 'panels.finalAmount.confirm', { amount }) : t('panels.finalAmount.pay', { amount })}
      onSubmit={toConfirm || hostActionKind(current) === 'pay' ? submit : undefined}
      others={guarantee.canReport ? [{ label: t('panels.finalAmount.contest'), onClick: guarantee.openReport }] : []}
    >
      <PanelFacts facts={[agreed !== null && { label: t('panels.finalAmount.quote'), value: money(agreed) }]} />
      {final !== null ? <PanelAmount hint={t('panels.finalAmount.final')}>{amount}</PanelAmount> : null}
      {current.completionNotes ? <PanelNote><strong>{supplier}</strong> «{current.completionNotes}»</PanelNote> : null}
      {(['Before', 'After'] as const).map((phase) => photosOf(phase).length > 0 ? (
        <section key={phase} className="space-y-2">
          <h3 className="text-sm font-semibold">{t(`panels.finalAmount.${phase}`)}</h3>
          <DeskPhotos photos={photosOf(phase)} title={t(`panels.finalAmount.${phase}`)} description={service} testId={`panel-photos-${phase}`} />
        </section>
      ) : null)}
      {!toConfirm && hostActionKind(current) === 'pay' ? <PanelNote>{t('panels.finalAmount.confirmedToPay')}</PanelNote> : null}
      {toConfirm && !guarantee.canReport ? <PanelNote>{t('panels.finalAmount.disagree', { name: supplier })}{contact ? ` ${contact}` : ''}</PanelNote> : null}
      {guarantee.dialogs}
      {session ? (
        <PayInterventionDialog session={session} supplierName={supplier} returnUrl={window.location.href} onClose={() => setSession(null)}
          onSubmitted={() => {
            setSession(null);
            void client.invalidateQueries({ queryKey: ['service-requests'] });
            done({ title: t('panels.finalAmount.sent', { amount }), body: t('panels.finalAmount.sentBody') });
          }} />
      ) : null}
    </PanelFrame>
  );
}
