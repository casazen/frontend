import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LogIn,
  CreditCard,
  ClipboardCheck,
  LogOut,
  ListChecks,
  ChevronDown,
} from 'lucide-react';

const groups = [
  {
    key: 'arrivals',
    icon: LogIn,
    types: [
      'CompleteGuestCheckIn',
      'CheckInPending',
      'CheckInLinkToSend',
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
      'MunicipalityTaxRateMissing',
      'TouristTaxDeadline',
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

export function TaskGroups<T>({
  items,
  typeOf,
  renderItem,
  summary,
  compact,
  expanded,
}: {
  items: readonly T[];
  typeOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  summary: (item: T) => string;
  compact?: boolean;
  expanded?: boolean;
}) {
  const { t } = useTranslation();
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const key = groups[taskGroupIndex(typeOf(item))].key;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }
  return (
    <div
      className={
        compact
          ? 'divide-y overflow-hidden rounded-xl border bg-card'
          : 'space-y-3'
      }
    >
      {groups.map(({ key, icon: Icon }) => {
        const rows = buckets.get(key);
        if (!rows?.length) return null;
        return (
          <details
            key={key}
            open={
              expanded ||
              (!compact && (key === 'arrivals' || key === 'payments'))
            }
            className={
              compact
                ? 'group'
                : 'group overflow-hidden rounded-xl border border-border bg-card'
            }
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <Icon className="size-4 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  {t(`taskGroups.${key}`)}
                  <span className="rounded-full bg-muted px-2 text-xs leading-5">
                    {rows.length}
                  </span>
                </span>
                <span className="block truncate text-sm text-muted-foreground group-open:hidden">
                  {summary(rows[0])}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 text-primary group-open:rotate-180"
              />
            </summary>
            <ul className="divide-y border-t px-4">{rows.map(renderItem)}</ul>
          </details>
        );
      })}
    </div>
  );
}
