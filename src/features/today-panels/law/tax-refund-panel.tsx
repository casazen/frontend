import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { checkInWizardApi } from '@/api/checkin-wizard.api';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { formatMoney } from '@/lib/money-format';
import type { TouristTaxCollection, TouristTaxRefundMethod } from '@/types/checkin-wizard.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelChoices, PanelNote } from '../panel-parts';

const METHODS: readonly TouristTaxRefundMethod[] = ['Cash', 'BankTransfer', 'Card'];

export default function TaxRefundPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const bookingId = item.bookingId ?? '';
  const tax = useQuery({ queryKey: ['today-panels', 'tax-refund', bookingId], queryFn: () => checkInWizardApi.getTouristTax(bookingId), gcTime: 0, staleTime: Infinity });
  if (tax.isError || !tax.data) return <PanelFrame loading={!tax.isError} failed={tax.isError && { error: getProblemMessage(tax.error, t), onRetry: () => void tax.refetch() }} />;
  if (!tax.data.collection) return <PanelFrame><PanelNote>{t('panels.law.refund.unknown')}</PanelNote></PanelFrame>;
  return <Refund bookingId={bookingId} collection={tax.data.collection} />;
}

function parseAmount(text: string): number | null {
  const value = text.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(value) ? Number(value) : null;
}

function Refund({ bookingId, collection }: { bookingId: string; collection: TouristTaxCollection }) {
  const { t, i18n } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const { refundDue, held = 0, cardRefundable = 0, currency } = collection;
  const [typed, setTyped] = useState('');
  const [method, setMethod] = useState<TouristTaxRefundMethod | null>(null);
  const asks = refundDue <= 0;
  const amount = asks ? parseAmount(typed) : refundDue;
  const valid = amount !== null && amount > 0 && amount <= held;
  const money = (value: number) => formatMoney(value, currency, i18n.language, t);
  const name = item.stay?.guestName ?? '';

  const record = () => void action.run(async () => {
    if (amount === null || method === null) return;
    await checkInWizardApi.recordTouristTaxRefund(bookingId, { amount, method });
    return { title: t('panels.law.refund.done', { amount: money(amount), name }), body: method === 'Card' ? t('panels.law.refund.doneCard') : undefined };
  });
  const nothing = () => void action.run(async () => {
    await checkInWizardApi.recordTouristTaxRefund(bookingId, { amount: 0, method: 'Cash' });
    return { title: t('panels.law.refund.nothingDone') };
  }, { key: 'nothing' });

  return (
    <PanelFrame action={action} submitLabel={t(method === 'Card' ? 'panels.law.refund.submitCard' : 'panels.law.refund.submit')} onSubmit={record}
      others={asks ? [{ label: t('panels.law.refund.nothing'), onClick: nothing, key: 'nothing' }] : []}>
      {asks ? (
        <>
          <PanelNote>{t('panels.law.refund.check', { held: money(held) })}</PanelNote>
          <PanelField label={t('panels.law.refund.amount', { currency })} needed={!valid} error={typed && !valid ? t('panels.law.refund.amountInvalid', { held: money(held) }) : undefined}>
            <Input inputMode="decimal" className="h-11 w-40" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </PanelField>
        </>
      ) : <PanelAmount hint={t('panels.law.refund.why')}>{money(refundDue)}</PanelAmount>}
      <PanelChoices needed={method === null} legend={t('panels.law.refund.how')}>
        {METHODS.filter((value) => value !== 'Card' || (amount !== null && amount > 0 && cardRefundable >= amount)).map((value) => (
          <ChoiceCard key={value} name="refund-method" value={value} title={t(`panels.law.refund.method.${value}`)} description={value === 'Card' ? t('panels.law.refund.cardHint') : undefined}
            checked={method === value} onChange={() => setMethod(value)} />
        ))}
      </PanelChoices>
    </PanelFrame>
  );
}
