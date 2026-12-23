import { useTranslation } from 'react-i18next';
import { DeskPill } from '@/components/shared/desk/desk';
import { deskMoment, deskTime, isDeskToday } from '@/lib/desk-when';
import type { SupplierServiceRequest } from '@/types/service-request';
import { SUPPLIER_STATES, supplierStateOf } from './supplier-state';

export function SupplierStatePill({ request, ...props }: { request: SupplierServiceRequest; 'data-testid'?: string }) {
  const { t, i18n } = useTranslation();
  const state = supplierStateOf(request);
  const due = state === 'replyDispute' ? request.dispute?.replyDueAt : null;
  return (
    <DeskPill tone={SUPPLIER_STATES[state]} data-state={state} data-status={request.status} {...props}>
      {due ? (isDeskToday(due) ? t('supplier.state.replyToday', { time: deskTime(due, i18n.language) }) : t('supplier.state.replyBy', { when: deskMoment(due, i18n.language) })) : t(`supplier.state.${state}`)}
    </DeskPill>
  );
}
