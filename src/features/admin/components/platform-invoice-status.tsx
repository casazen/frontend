import { useTranslation } from 'react-i18next';
import { CircleAlert, CircleCheck, Clock, FilePenLine, Send, TriangleAlert } from 'lucide-react';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { cn } from '@/lib/utils';

const states = {
  queued: { tone: 'info', icon: Clock },
  ready: { tone: 'info', icon: FilePenLine },
  rejected: { tone: 'danger', icon: CircleAlert },
  review: { tone: 'warning', icon: TriangleAlert },
  delivered: { tone: 'success', icon: CircleCheck },
  manual_required: { tone: 'warning', icon: FilePenLine },
  pending: { tone: 'info', icon: Clock },
  failed: { tone: 'danger', icon: CircleAlert },
  submitted: { tone: 'success', icon: Send },
  manual_issued: { tone: 'success', icon: CircleCheck },
} as const;

export function PlatformInvoiceStatus({ invoice }: { invoice: PlatformInvoice }) {
  const { t } = useTranslation();
  const status = invoice.sdiStatus;
  const { tone, icon: Icon } = states[status] ?? { tone: 'neutral', icon: Clock };
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ring-1 ring-inset', STATUS_TONE_CLASSES[tone])}>
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {t(`admin.billing.status.${status}`, { defaultValue: status })}
      </span>
      {invoice.taxReviewReason && status !== 'review' && (
        <span className="inline-flex items-center gap-1.5 text-warning-foreground">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {t('admin.billing.taxReview')}
        </span>
      )}
    </span>
  );
}
