import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { delegationKey, supplierDocumentsKey, useFiscalDelegation } from '@/queries/use-fiscal-delegation';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fiscalDelegationApi } from '@/api/fiscal-delegation.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { PlainSection } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard } from '@/components/ui/choice-card';
import { SkeletonLine } from '@/components/ui/skeleton';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { SdiQuotaPanel } from '@/features/billing/components/sdi-quota';
import { FiscalAddon } from '@/features/billing/components/fiscal-addon';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { FISCAL_DOCUMENTS_KEY } from '@/queries/use-fiscal-documents';
import { BILLING_SETUP_PATH } from './billing-wizard/billing-wizard-ids';
import { ACCOUNT_INVOICES_PATH, FISCAL_DOCUMENTS_PATH } from './documents/document-paths';

/** Purchasing the module and granting the mandate are independent actions. Only the server can report both as active. */
export function FiscalDelegationPanel({ supplier = false, profileReady = true, insideDocuments = false }: { supplier?: boolean; profileReady?: boolean; insideDocuments?: boolean }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const query = useFiscalDelegation(supplier);
  const [consent, setConsent] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = query.data;
  const refreshDocuments = () => client.invalidateQueries({ queryKey: supplier ? supplierDocumentsKey : FISCAL_DOCUMENTS_KEY });

  async function save(delegated: boolean) {
    if (busy || (delegated && (!consent || !state?.addonActive || !profileReady))) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await fiscalDelegationApi.save(supplier, delegated);
      client.setQueryData(delegationKey(supplier), updated);
      setConsent(false);
      void refreshDocuments();
    } catch (failure) {
      setError(getProblemMessage(failure, t) ?? t('eInvoice.saveError'));
      void query.refetch();
    } finally {
      setBusy(false);
    }
  }

  if (query.isPending) return <SkeletonLine lines={3} label={t('eInvoice.title')} />;
  if (query.isError || !state) return <ErrorState title={t('eInvoice.loadError')} error={query.error} onRetry={() => void query.refetch()} />;
  const date = state.delegated ? state.grantedAt : state.revokedAt;

  return (
    <PlainSection title={t('eInvoice.title')} data-testid="fiscal-delegation">
      <div className="space-y-4 text-sm">
        <Alert variant={state.canSubmit ? 'success' : 'info'} title={t(state.addonActive ? 'eInvoice.active' : 'eInvoice.inactive')}>
          {t(state.canSubmit ? 'eInvoice.automatic' : 'eInvoice.manual')}
        </Alert>
        {!state.addonActive && !supplier && insideDocuments && <FiscalAddon supplier={false} onActivated={() => { void query.refetch(); }} />}
        {!state.addonActive && supplier && (
          <Button asChild size="sm" variant="outline"><Link to="/app/supplier/settings?tab=piano">{t('supplierPlan.view')}</Link></Button>
        )}
        {state.addonActive && (supplier || insideDocuments) && <SdiQuotaPanel supplier={supplier} />}
        {!state.addonActive && !supplier && insideDocuments && (
          <Button asChild size="sm" variant="outline"><Link to={ACCOUNT_BILLING_PATH}>{t('commercial.managePlan')}</Link></Button>
        )}
        {!supplier && (
          <div className="flex flex-wrap gap-3">
            <Button asChild size="sm" variant="outline"><Link to={BILLING_SETUP_PATH}>{t('eInvoice.profile')}</Link></Button>
            {!insideDocuments && <Button asChild size="sm" variant="outline"><Link to={FISCAL_DOCUMENTS_PATH}>{t('eInvoice.documents')}</Link></Button>}
          </div>
        )}
        {date && (
          <p>{t(state.delegated ? 'eInvoice.granted' : 'eInvoice.revoked', {
            date: formatRomeDateTime(date, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
          })}</p>
        )}
        {state.delegated ? (
          <Button variant="outline" onClick={() => setRevoking(true)} disabled={busy}>{t('eInvoice.revoke')}</Button>
        ) : state.addonActive && profileReady ? (
          <>
            <ChoiceCard type="checkbox" checked={consent} disabled={busy}
              onChange={(event) => setConsent(event.target.checked)}
              title={t('eInvoice.consent')} data-testid="fiscal-consent" />
            <Button disabled={!consent || busy} loading={busy} onClick={() => void save(true)}>{t('eInvoice.grant')}</Button>
          </>
        ) : state.addonActive ? <p>{t('eInvoice.saveFirst')}</p> : null}
        {error && <Alert variant="danger">{error}</Alert>}
        <p className="text-foreground/70">{t('eInvoice.platform')}</p>
      </div>
      <ConfirmationDialog open={revoking} onOpenChange={setRevoking} title={t('eInvoice.revoke')}
        description={t('eInvoice.revokeHint')} confirmLabel={t('eInvoice.revoke')} isLoading={busy} onConfirm={() => save(false)} />
    </PlainSection>
  );
}

export function HostFiscalDelegation() {
  const { contexts } = useWorkspace();
  const { flags } = useFeatureFlags();
  const { t } = useTranslation();
  if (!contexts.some(ctx => ctx.contextKey === 'short-rent' && ctx.permissions.includes('payment.read'))) return null;
  if (flags.fiscalDocumentIssuance && contexts.some(ctx => ctx.contextKey === 'account' && ctx.permissions.includes('org.billing.manage'))) {
    return (
      <PlainSection title={t('eInvoice.title')}>
        <Button asChild variant="outline"><Link to={ACCOUNT_INVOICES_PATH}>{t('nav.organizationInvoices')}</Link></Button>
      </PlainSection>
    );
  }
  return <FiscalDelegationPanel />;
}
