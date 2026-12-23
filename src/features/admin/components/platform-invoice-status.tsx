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

const PILL = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 leading-5 ring-1 ring-inset';

export function PlatformInvoiceStatus({ invoice, environment = 'exceptions' }: {
  invoice: PlatformInvoice | PlatformBill;
  /** `always` on the record; in a table only a trial, or a rejection of the real SDI, says where the document went; on a phone only a trial. */
  environment?: 'always' | 'exceptions' | 'trials';
}) {
  const { t } = useTranslation();
  const status = invoiceStatus(invoice);
  const { tone, icon: Icon } = states[status as keyof typeof states] ?? { tone: 'neutral', icon: Clock };
  const live = invoice.approvedSandbox === false && (environment === 'always' || (environment === 'exceptions' && status === 'rejected'));
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
      <span className={cn(PILL, STATUS_TONE_CLASSES[tone])}>
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {t(`admin.billing.status.${status}`, { defaultValue: status })}
      </span>
      {(invoice.approvedSandbox || live) && (
        <span className={cn(PILL, STATUS_TONE_CLASSES[live ? 'neutral' : 'info'])}>{t(live ? 'admin.billing.liveMode' : 'admin.billing.testMode')}</span>
      )}
      {'taxReviewReason' in invoice && invoice.taxReviewReason && (
        <span className={cn(PILL, STATUS_TONE_CLASSES.warning)}>{t('admin.billing.taxReview')}</span>
      )}
    </span>
  );
}
