import { deskDay, deskMoment, requestCode } from '@/lib/desk-when';
import { aboutRequest, requestTitle } from './request-model';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import {
  useAcceptServiceRequestAsBackup,
  useCancelServiceRequest,
  useCompleteServiceRequest,
  useRecordOfflineServiceRequestPayment,
  useRejectServiceRequest,
  useRequestServiceRequestPayment,
  useSendServiceRequestQuote,
  useTakeServiceRequest,
  useWithdrawServiceRequestQuote,
} from '@/queries/use-service-requests';
import { useSupplierSuspended } from '@/queries/supplier/use-profile';
import type { SupplierServiceRequest } from '@/types/service-request';
import { RejectServiceRequestDialog } from '../components/reject-service-request-dialog';
import { CompleteDialog } from './complete-dialog';
import { QuoteSheet } from './quote-sheet';
import { RecordPaymentDialog } from './record-payment-dialog';

export interface RequestActions {
  suspended: boolean;
  busy: boolean;
  takingId: string | null;
  acceptingBackupId: string | null;
  completingId: string | null;
  remindingId: string | null;
  take: (id: string) => void;
  acceptBackup: (id: string) => void;
  complete: (request: SupplierServiceRequest) => void;
  askReject: (id: string, request?: SupplierServiceRequest) => void;
  askCancel: (id: string, request?: SupplierServiceRequest) => void;
  askQuote: (request: SupplierServiceRequest) => void;
  askWithdrawQuote: (id: string) => void;
  remindPayment: (id: string) => void;
  askRecordPayment: (request: SupplierServiceRequest) => void;
  dialog: ReactNode;
}

type Asking =
  | { kind: 'complete'; request: SupplierServiceRequest }
  | { kind: 'reject'; id: string; request?: SupplierServiceRequest }
  | { kind: 'cancel'; id: string; request?: SupplierServiceRequest }
  | { kind: 'withdrawQuote'; id: string }
  | { kind: 'quote'; request: SupplierServiceRequest }
  | { kind: 'recordPayment'; request: SupplierServiceRequest };

/**
 * What the supplier can do about a request (take, complete, refuse, cancel, answer with a quote, take the quote back, remind the payer,
 * record a payment received outside CasaZen), shared by the list, the drawer and the page of the request. `onChanged` runs when the
 * server refuses an action because the request changed meanwhile (409, 422: the customer cancelled while the supplier was taking it),
 * so that whoever shows the request reads it again.
 */
export function useRequestActions(onChanged?: () => void): RequestActions {
  const { t, i18n } = useTranslation();
  const take = useTakeServiceRequest();
  const acceptBackup = useAcceptServiceRequestAsBackup();
  const complete = useCompleteServiceRequest();
  const reject = useRejectServiceRequest();
  const cancel = useCancelServiceRequest();
  const sendQuote = useSendServiceRequestQuote();
  const withdrawQuote = useWithdrawServiceRequestQuote();
  const remind = useRequestServiceRequestPayment();
  const recordPayment = useRecordOfflineServiceRequestPayment();
  const suspended = useSupplierSuspended();
  const [asking, setAsking] = useState<Asking | null>(null);
  const { mutate: mutateTake } = take;
  const { mutate: mutateAcceptBackup } = acceptBackup;
  const { mutate: mutateRemind } = remind;
  const takeRequest = useCallback((id: string) => mutateTake(id, { onError: onChanged }), [mutateTake, onChanged]);
  const acceptBackupRequest = useCallback((id: string) => mutateAcceptBackup(id, { onError: onChanged }), [mutateAcceptBackup, onChanged]);
  const completeRequest = useCallback((request: SupplierServiceRequest) => setAsking({ kind: 'complete', request }), []);
  const remindPayment = useCallback((id: string) => mutateRemind(id, { onError: onChanged }), [mutateRemind, onChanged]);
  const askReject = useCallback((id: string, request?: SupplierServiceRequest) => setAsking({ kind: 'reject', id, request }), []);
  const askCancel = useCallback((id: string, request?: SupplierServiceRequest) => setAsking({ kind: 'cancel', id, request }), []);
  const askQuote = useCallback((request: SupplierServiceRequest) => setAsking({ kind: 'quote', request }), []);
  const askWithdrawQuote = useCallback((id: string) => setAsking({ kind: 'withdrawQuote', id }), []);
  const askRecordPayment = useCallback((request: SupplierServiceRequest) => setAsking({ kind: 'recordPayment', request }), []);
  const close = () => setAsking(null);

  let dialog: ReactNode = null;
  if (asking?.kind === 'complete') {
    const { request } = asking;
    dialog = (
      <CompleteDialog
        key={request.id}
        request={request}
        isPending={complete.isPending}
        onCancel={close}
        onConfirm={(notes) => complete.mutate({ id: request.id, notes }, { onSuccess: close, onError: onChanged })}
      />
    );
  } else if (asking?.kind === 'reject') {
    const { id, request } = asking;
    dialog = (
      <RejectServiceRequestDialog
        key={id}
        open
        about={request ? `${requestTitle(request, t)} · ${requestCode(request.id)}` : undefined}
        isPending={reject.isPending}
        onCancel={close}
        onConfirm={(reason) => reject.mutate({ id, reason }, { onSuccess: close, onError: onChanged })}
      />
    );
  } else if (asking?.kind === 'cancel') {
    const { id, request } = asking;
    dialog = (
      <RejectServiceRequestDialog
        key={`cancel-${id}`}
        mode="cancel"
        open
        about={request ? aboutRequest(request, t, i18n.language, deskMoment) : undefined}
        isPending={cancel.isPending}
        onCancel={close}
        onConfirm={(reason) => cancel.mutate({ id, reason }, { onSuccess: close, onError: onChanged })}
      />
    );
  } else if (asking?.kind === 'quote') {
    const { request } = asking;
    dialog = (
      <QuoteSheet
        key={`quote-${request.id}`}
        request={request}
        isPending={sendQuote.isPending}
        onCancel={close}
        onSubmit={(quote) => sendQuote.mutate({ id: request.id, quote }, { onSuccess: close, onError: onChanged })}
      />
    );
  } else if (asking?.kind === 'withdrawQuote') {
    const { id } = asking;
    dialog = (
      <ConfirmationDialog look="desk"
        key={`withdraw-${id}`}
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title={t('supplier.requests.quote.withdraw.title')}
        description={t('supplier.requests.quote.withdraw.description')}
        confirmLabel={t('supplier.requests.quote.withdraw.confirm')}
        cancelLabel={t('supplier.requests.quote.withdraw.back')}
        consequences={[t('supplier.requests.quote.withdraw.again'), t('supplier.requests.quote.withdraw.silent')]}
        isLoading={withdrawQuote.isPending}
        onConfirm={() => withdrawQuote.mutate(id, { onError: onChanged })}
      />
    );
  } else if (asking?.kind === 'recordPayment') {
    const { request } = asking;
    dialog = (
      <RecordPaymentDialog
        key={`record-${request.id}`}
        about={aboutRequest(request, t, i18n.language, deskDay)}
        online={request.paymentMode === 'Online'}
        isPending={recordPayment.isPending}
        onCancel={close}
        onConfirm={(reason) => recordPayment.mutate({ id: request.id, reason: reason || undefined }, { onError: onChanged })}
      />
    );
  }

  return {
    suspended,
    busy:
      take.isPending ||
      acceptBackup.isPending ||
      complete.isPending ||
      reject.isPending ||
      cancel.isPending ||
      sendQuote.isPending ||
      withdrawQuote.isPending ||
      remind.isPending ||
      recordPayment.isPending,
    takingId: take.isPending ? (take.variables ?? null) : null,
    acceptingBackupId: acceptBackup.isPending ? (acceptBackup.variables ?? null) : null,
    completingId: complete.isPending ? (complete.variables?.id ?? null) : null,
    remindingId: remind.isPending ? (remind.variables ?? null) : null,
    take: takeRequest,
    acceptBackup: acceptBackupRequest,
    complete: completeRequest,
    askReject,
    askCancel,
    askQuote,
    askWithdrawQuote,
    remindPayment,
    askRecordPayment,
    dialog,
  };
}
