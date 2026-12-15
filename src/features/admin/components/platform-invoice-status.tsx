import { useTranslation } from 'react-i18next';
import { CircleAlert, CircleCheck, Clock, FilePenLine, FlaskConical, MailWarning, Send, TriangleAlert } from 'lucide-react';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import type { PlatformBill } from '@/api/platform-fiscal.api';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { cn } from '@/lib/utils';
import { invoiceStatus } from '../lib/platform-invoice';

const states = {
  draft: { tone: 'info', icon: FilePenLine },
  queued: { tone: 'info', icon: Clock },
  ready: { tone: 'info', icon: FilePenLine },
  rejected: { tone: 'danger', icon: CircleAlert },
  review: { tone: 'warning', icon: TriangleAlert },
  delivered: { tone: 'success', icon: CircleCheck },
  manual_required: { tone: 'warning', icon: FilePenLine },
  pending: { tone: 'info', icon: Clock },
  failed: { tone: 'danger', icon: CircleAlert },
  submitted: { tone: 'info', icon: Send },
  manual_issued: { tone: 'success', icon: CircleCheck },
  uncertain: { tone: 'warning', icon: CircleAlert },
  non_delivery: { tone: 'warning', icon: MailWarning },
  sending: { tone: 'info', icon: Send },
  simulated: { tone: 'info', icon: FlaskConical },
} as const;

export function PlatformInvoiceStatus({ invoice }: { invoice: PlatformInvoice | PlatformBill }) {
  const { t } = useTranslation();
  const status = invoiceStatus(invoice);
  const { tone, icon: Icon } = states[status as keyof typeof states] ?? { tone: 'neutral', icon: Clock };
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ring-1 ring-inset', STATUS_TONE_CLASSES[tone])}>
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {t(`admin.billing.status.${status}`, { defaultValue: status })}
      </span>
      {invoice.approvedSandbox && status !== 'simulated' && (
        <span className="text-info-foreground">{t('admin.billing.testMode')}</span>
      )}
      {'taxReviewReason' in invoice && invoice.taxReviewReason && status !== 'review' && (
        <span className="inline-flex items-center gap-1.5 text-warning-foreground">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {t('admin.billing.taxReview')}
        </span>
      )}
    </span>
  );
}
