import { useState } from 'react';
import { ArrowUpRight, FilePenLine, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { PanelAmounts, PlatformFiscalDetail } from '@/features/platform-fiscal/platform-bill-detail';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useStaffAccess } from '../use-staff-access';
import { awaitingTotals, invoiceMoney, invoiceNumber } from '../lib/platform-invoice';
import { InvoicePreservation, InvoiceTimeline, IssuanceNotice, PlatformIssuanceActions } from './platform-issuance-actions';
import { PlatformPanelActions, type PanelAction } from './platform-panel-actions';
import { SdiReceipt } from './sdi-receipt';
import { SdiActionDialog, type SdiAction } from './sdi-action-dialog';

interface Props {
  invoice: PlatformInvoice;
  configured: boolean;
  footerSlot?: HTMLElement | null;
}

export function PlatformInvoiceDetail({ invoice, configured, footerSlot }: Props) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const [action, setAction] = useState<SdiAction | null>(null);
  const canManage = useStaffAccess()('/app/admin/workspaces');
  // Never send a second XML while the invoicing job owns the invoice, even with its feature flag off.
  const issuing = flags.platformFiscalAutomation;
  const legacy = invoice.automationKind === null && !invoice.hasDraft;
  const canIssue = legacy && !invoice.dispatchState && !invoice.fiscalNumber && !invoice.sdiTransmissionId && ['manual_required', 'pending', 'failed'].includes(invoice.sdiStatus);
  const hasData = Boolean(invoice.stripeInvoiceNumber && invoice.currency && invoice.customerCountry && (invoice.vatId || invoice.fiscalCode));
  const canUpload = !issuing && canIssue && configured && hasData && !invoice.taxReviewReason && !invoice.ossApplied;
  const taxLabel = (reason: string) => t(`admin.billing.tax.${reason}`, { defaultValue: reason });
  const money = (value: number) => invoiceMoney(invoice, i18n.language, value);
  const stripeRef = invoice.stripeInvoiceNumber || invoice.stripeInvoiceId;

  const facts: [string, React.ReactNode][] = [
    ...(invoice.sdiTransmissionId ? [[t(invoice.sdiStatus === 'manual_issued' ? 'admin.billing.reference' : 'admin.billing.outcome.reference'), invoice.sdiTransmissionId] as [string, string]] : []),
    ...(invoice.sdiStatusUpdatedAt ? [[t('admin.billing.updated'), formatRomeDateTime(invoice.sdiStatusUpdatedAt, i18n.language, { dateStyle: 'short', timeStyle: 'short' })] as [string, string]] : []),
    ...(invoice.fiscalDate ? [[t('admin.billing.fiscalDate'), formatStayDate(invoice.fiscalDate, i18n.language)] as [string, string]] : []),
    ...(stripeRef ? [[t('admin.billing.stripeRef'), stripeRef] as [string, string]] : []),
    ...(awaitingTotals(invoice) && invoice.commissionAmount != null ? [[t('admin.billing.commissionAmount'), money(invoice.commissionAmount)] as [string, string]] : []),
  ];
  const taxAlert = invoice.taxReviewReason && (
    <Alert variant="warning" title={taxLabel(invoice.taxReviewReason)}>
      {canIssue && t(issuing ? 'admin.billing.checkTax' : 'admin.billing.reviewHint')}
    </Alert>
  );
  const manual: PanelAction[] = canIssue ? [{ id: 'manual', icon: FilePenLine, label: `${t('admin.billing.manual')}…`, onSelect: () => setAction('manual') }] : [];
  const upload: PanelAction[] = canUpload ? [{
    id: 'submit', icon: Send, onSelect: () => setAction('submit'),
    label: `${t(invoice.sdiStatus === 'failed' ? 'admin.billing.retry' : 'admin.billing.submit')}…`,
  }] : [];
  const external = [...upload, ...manual];

  const people = (
    <>
      <PanelSection title={t('admin.billing.customer')}>
        <PanelFacts items={[
          [t('admin.billing.workspace'), canManage ? (
            <Link className="inline-flex items-center gap-1 font-semibold text-primary-text underline-offset-4 hover:underline pointer-coarse:min-h-11"
              to={`/app/admin/workspaces?q=${encodeURIComponent(invoice.orgId)}`}>
              {invoice.orgName || invoice.orgId}<ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          ) : invoice.orgName || invoice.orgId],
          [t('admin.billing.vatId'), invoice.vatId || '—'],
          [t('admin.billing.fiscalCode'), invoice.fiscalCode || '—'],
          [t('admin.billing.customerCountry'), invoice.customerCountry || '—'],
          [t('admin.billing.recipient'), invoice.sdiRecipientCode || '—'],
          [t('admin.billing.pec'), invoice.pecEmail || '—'],
        ]} />
      </PanelSection>
      {(legacy || stripeRef) && (
        <PanelSection title={t('admin.billing.taxData')}>
          <PanelFacts items={[
            [t('admin.billing.stripeId'), invoice.stripeInvoiceId || '—'],
            [t('admin.billing.treatment'), taxLabel(invoice.vatTreatment)],
            [t('admin.billing.rate'), invoice.vatRatePercent == null ? '—' : `${invoice.vatRatePercent.toLocaleString(i18n.language)}%`],
            [t('admin.billing.taxCountry'), invoice.taxCountry || '—'],
            [t('admin.billing.oss'), t(invoice.ossApplied ? 'admin.billing.yes' : 'admin.billing.no')],
            ...(invoice.customerVatIdVerification ? [[t('admin.billing.verification'), t(`admin.billing.vies.${invoice.customerVatIdVerification}`, { defaultValue: invoice.customerVatIdVerification })] as [string, string]] : []),
            ...(invoice.taxabilityReasons ? [[t('admin.billing.reasons'), invoice.taxabilityReasons] as [string, string]] : []),
          ]} />
        </PanelSection>
      )}
      {invoice.events && <InvoiceTimeline events={invoice.events} problem={invoice.sdiError} />}
    </>
  );

  if (!legacy && issuing && invoice.automationKind) {
    return <PlatformFiscalDetail id={invoice.id} footerSlot={footerSlot} facts={facts} notice={invoice.sdiError ? taxAlert : undefined}>{people}</PlatformFiscalDetail>;
  }

  return (
    <div className="space-y-4 text-sm [overflow-wrap:anywhere]">
      <PanelSection title={t('admin.billing.sdiStatus')}>
        {!legacy && <Alert variant="warning">{t('admin.billing.automationOff')}</Alert>}
        {legacy && issuing && <IssuanceNotice invoice={invoice} />}
        {invoice.sdiStatus === 'failed' && (
          <Alert variant="danger" title={t('admin.billing.failed')}>{invoice.sdiError}</Alert>
        )}
        {taxAlert}
        {canIssue && !issuing && invoice.ossApplied && <Alert variant="warning">{t('admin.billing.ossHint')}</Alert>}
        {canIssue && !issuing && configured && !hasData && <Alert variant="warning">{t('admin.billing.incomplete')}</Alert>}
        {facts.length > 0 && <PanelFacts items={facts} />}
        <PanelAmounts net={money(invoice.amountExVat)} vat={money(invoice.vatAmount)} total={money(invoice.totalAmount)} />
        {!legacy ? null : issuing ? (
          <PlatformIssuanceActions invoice={invoice} extra={manual} footerSlot={footerSlot} />
        ) : (
          <>
            {invoice.sdiStatus === 'submitted' && (configured ? <SdiReceipt invoiceId={invoice.id} /> : <p>{t('admin.billing.submittedHint')}</p>)}
            <PlatformPanelActions main={external[0]} more={external.slice(1)} footerSlot={footerSlot} />
          </>
        )}
      </PanelSection>
      {people}
      {legacy && issuing && <InvoicePreservation invoice={invoice} />}
      {canIssue && action && (action === 'manual' || canUpload) && (
        <SdiActionDialog
          invoiceId={invoice.id}
          description={[invoice.orgName, invoiceNumber(invoice), money(invoice.totalAmount)].join(' · ')}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}
