import { useState } from 'react';
import { ArrowUpRight, FilePenLine, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStaffAccess } from '../use-staff-access';
import { Link } from 'react-router-dom';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PlatformFiscalDetail } from '@/features/platform-fiscal/platform-fiscal-page';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { awaitingTotals, invoiceMoney, invoiceNumber } from '../lib/platform-invoice';
import { InvoiceTimeline, PlatformIssuanceActions } from './platform-issuance-actions';
import { PlatformInvoiceStatus } from './platform-invoice-status';
import { SdiReceipt } from './sdi-receipt';
import { SdiActionDialog, type SdiAction } from './sdi-action-dialog';

export function PlatformInvoiceDetail({ invoice, configured }: { invoice: PlatformInvoice; configured: boolean }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const [action, setAction] = useState<SdiAction | null>(null);
  const updatedAt = invoice.sdiStatusUpdatedAt && formatRomeDateTime(invoice.sdiStatusUpdatedAt, i18n.language, {
    dateStyle: 'short', timeStyle: 'short',
  });
  // Never send a second XML while the invoicing job owns the invoice, even with its feature flag off.
  const issuing = flags.platformFiscalAutomation;
  const legacy = invoice.automationKind === null && !invoice.hasDraft;
  const canIssue = legacy && !invoice.dispatchState && !invoice.fiscalNumber && !invoice.sdiTransmissionId && ['manual_required', 'pending', 'failed'].includes(invoice.sdiStatus);
  const hasData = Boolean(invoice.stripeInvoiceNumber && invoice.currency && invoice.customerCountry && (invoice.vatId || invoice.fiscalCode));
  const canUpload = !issuing && canIssue && configured && hasData && !invoice.taxReviewReason && !invoice.ossApplied;
  const taxLabel = (reason: string) => t(`admin.billing.tax.${reason}`, { defaultValue: reason });
  const field = (label: string, value: string | null) => (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium [overflow-wrap:anywhere]">{value || '—'}</dd>
    </div>
  );

  const canManage = useStaffAccess()('/app/admin/workspaces');
  const workspace = !canManage ? <strong>{invoice.orgName || invoice.orgId}</strong> : (
    <Link
      className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline [overflow-wrap:anywhere]"
      to={`/app/admin/workspaces?q=${encodeURIComponent(invoice.orgId)}`}
    >
      {invoice.orgName || invoice.orgId}
      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );

  if (!legacy) {
    return (
      <div className="space-y-4 text-sm [overflow-wrap:anywhere]">
        {workspace}
        {invoice.fiscalDate && (
          <dl>{field(t('admin.billing.fiscalDate'), formatStayDate(invoice.fiscalDate, i18n.language))}</dl>
        )}
        {awaitingTotals(invoice) && invoice.commissionAmount != null && (
          <dl>{field(t('admin.billing.commissionAmount'), invoiceMoney(invoice, i18n.language, invoice.commissionAmount))}</dl>
        )}
        {invoice.stripeInvoiceNumber && (
          <dl>{field(t('admin.billing.stripeRef'), invoice.stripeInvoiceNumber)}</dl>
        )}
        {invoice.taxReviewReason && <Alert variant="warning" title={taxLabel(invoice.taxReviewReason)} />}
        {issuing && invoice.automationKind ? (
          <PlatformFiscalDetail id={invoice.id} />
        ) : (
          <>
            <PlatformInvoiceStatus invoice={invoice} />
            <Alert variant="warning">{t('admin.billing.automationOff')}</Alert>
          </>
        )}
        {invoice.events && <InvoiceTimeline events={invoice.events} />}
      </div>
    );
  }

  return (
    <div className="space-y-5 text-sm">
      {workspace}
      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-4 tabular-nums">
        {field(t('admin.billing.net'), invoiceMoney(invoice, i18n.language, invoice.amountExVat))}
        {field(t('admin.billing.vat'), invoiceMoney(invoice, i18n.language, invoice.vatAmount))}
        <div className="col-span-2 border-t pt-3">
          <dt className="text-muted-foreground">{t('admin.billing.total')}</dt>
          <dd className="text-2xl font-semibold">{invoiceMoney(invoice, i18n.language)}</dd>
        </div>
      </dl>
      <section className="space-y-3">
        <h3 className="text-base font-semibold">{t('admin.billing.sdiStatus')}</h3>
        <PlatformInvoiceStatus invoice={invoice} />
        {issuing && <PlatformIssuanceActions invoice={invoice} />}
        {!issuing && invoice.sdiStatus === 'submitted' && (
          configured ? <SdiReceipt invoiceId={invoice.id} /> : <p>{t('admin.billing.submittedHint')}</p>
        )}
        <dl className="grid grid-cols-2 gap-3">
          {invoice.sdiTransmissionId && field(t('admin.billing.reference'), invoice.sdiTransmissionId)}
          {updatedAt && field(t('admin.billing.updated'), updatedAt)}
        </dl>
        {invoice.sdiStatus === 'failed' && (
          <Alert variant="danger" title={t('admin.billing.failed')}>{invoice.sdiError}</Alert>
        )}
        {invoice.taxReviewReason && (
          <Alert variant="warning" title={taxLabel(invoice.taxReviewReason)}>
            {canIssue && t(issuing ? 'admin.billing.checkTax' : 'admin.billing.reviewHint')}
          </Alert>
        )}
        {canIssue && !issuing && invoice.ossApplied && <Alert variant="warning">{t('admin.billing.ossHint')}</Alert>}
        {canIssue && !issuing && configured && !hasData && <Alert variant="warning">{t('admin.billing.incomplete')}</Alert>}
      </section>
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-base font-semibold">{t('admin.billing.customer')}</h3>
        <dl className="grid grid-cols-2 gap-3">
          {field(t('admin.billing.vatId'), invoice.vatId)}
          {field(t('admin.billing.fiscalCode'), invoice.fiscalCode)}
          {field(t('admin.billing.customerCountry'), invoice.customerCountry)}
          {field(t('admin.billing.recipient'), invoice.sdiRecipientCode)}
          {field(t('admin.billing.pec'), invoice.pecEmail)}
        </dl>
      </section>
      <section className="space-y-3 border-t pt-4">
        <h3 className="text-base font-semibold">{t('admin.billing.taxData')}</h3>
        <dl className="grid grid-cols-2 gap-3">
          {field(t('admin.billing.stripeId'), invoice.stripeInvoiceId)}
          {field(t('admin.billing.treatment'), taxLabel(invoice.vatTreatment))}
          {field(t('admin.billing.rate'), invoice.vatRatePercent == null ? null : `${invoice.vatRatePercent.toLocaleString(i18n.language)}%`)}
          {field(t('admin.billing.taxCountry'), invoice.taxCountry)}
          {field(t('admin.billing.oss'), t(invoice.ossApplied ? 'admin.billing.yes' : 'admin.billing.no'))}
          {invoice.customerVatIdVerification && field(t('admin.billing.verification'), invoice.customerVatIdVerification)}
          {invoice.taxabilityReasons && field(t('admin.billing.reasons'), invoice.taxabilityReasons)}
        </dl>
      </section>
      {invoice.events && <InvoiceTimeline events={invoice.events} />}
      {canIssue && (
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:flex-wrap">
          {canUpload && (
            <Button onClick={() => setAction('submit')}>
              <Send aria-hidden="true" className="size-4" />
              {t(invoice.sdiStatus === 'failed' ? 'admin.billing.retry' : 'admin.billing.submit')}
            </Button>
          )}
          <Button variant="outline" onClick={() => setAction('manual')}>
            <FilePenLine aria-hidden="true" className="size-4" />
            {t(issuing ? 'admin.billing.reconcile' : 'admin.billing.manual')}
          </Button>
        </div>
      )}
      {canIssue && action && (action === 'manual' || canUpload) && (
        <SdiActionDialog
          invoiceId={invoice.id}
          description={[invoice.orgName, invoiceNumber(invoice), invoiceMoney(invoice, i18n.language)].join(' · ')}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}
