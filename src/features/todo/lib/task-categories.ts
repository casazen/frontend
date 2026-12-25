import {
  LogIn,
  CreditCard,
  ClipboardCheck,
  LogOut,
  ListChecks,
} from 'lucide-react';

export const groups = [
  {
    key: 'arrivals',
    icon: LogIn,
    types: [
      'CompleteGuestCheckIn',
      'CheckInPending',
      'CheckInLinkToSend',
      'CheckInArrivalFollowUp',
      'IdentityVerification',
    ],
  },
  {
    key: 'payments',
    icon: CreditCard,
    types: [
      'ReviewFailedPayment',
      'ConfirmFinalAmount',
      'PayServiceRequest',
      'SupplierPaymentReady',
      'TouristTaxRefundDue',
    ],
  },
  {
    key: 'compliance',
    icon: ClipboardCheck,
    types: [
      'ResolveAlloggiatiFailure',
      'SendAlloggiati',
      'AlloggiatiDeadline',
      'IstatDeadline',
      'ReceiptToRetrieve',
      'ReceiptToCheck',
      'IstatToCheck',
      'MunicipalityTaxRateMissing',
      'TouristTaxDeadline',
      'PoliceNotificationDue',
      'FiscalDocument',
      'CleaningVatToState',
      'SelfBillingRejected',
      'SelfBillingDraftsToReview',
    ],
  },
  { key: 'departures', icon: LogOut, types: ['CheckOut', 'CheckOutPending'] },
  { key: 'other', icon: ListChecks, types: [] },
];

export function taskGroupIndex(type: string) {
  const index = groups.findIndex((group) => group.types.includes(type));
  return index < 0 ? groups.length - 1 : index;
}

