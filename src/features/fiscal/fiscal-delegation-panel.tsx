import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { fiscalDelegationApi, type FiscalDelegation } from '@/api/fiscal-delegation.api';
import { WorkspaceSdiApi, type WorkspaceSdiIssuer } from '@/api/workspace-sdi.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { PlainSection } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { SkeletonLine } from '@/components/ui/skeleton';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { FiscalAddon } from '@/features/billing/components/fiscal-addon';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { delegationKey, supplierDocumentsKey, useFiscalDelegation } from '@/queries/use-fiscal-delegation';
import { FISCAL_DOCUMENTS_KEY, useSdiChannel } from '@/queries/use-fiscal-documents';
import { useWorkspaceSdi, workspaceSdiKey } from '@/queries/use-workspace-sdi';
import { BILLING_SETUP_PATH } from './billing-wizard/billing-wizard-ids';
import { FISCAL_DOCUMENTS_PATH } from './documents/document-paths';
import { IssuerActivation } from './issuer-activation';

interface DelegationProps {
  supplier: boolean;
  state: FiscalDelegation;
  issuer?: WorkspaceSdiIssuer;
  available: boolean;
  sandbox: boolean;
  profileReady: boolean;
}

function DelegationControls({ supplier, issuer, state, available, sandbox, profileReady }: DelegationProps) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [consent, setConsent] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const subscribed = !!issuer && issuer.included > 0;
  const delegated = !!issuer?.delegated || (!issuer?.owner && state.delegated);
  const primaryGrant = !!issuer && !issuer.owner && !delegated && state.addonActive;
  const date = !issuer?.owner && (state.delegated ? state.grantedAt : state.revokedAt);
  const activationReady = subscribed && profileReady && available && !issuer?.active && (issuer?.owner || state.canSubmit);
  function refresh() {
    void client.invalidateQueries({ queryKey: workspaceSdiKey(supplier) });
    void client.invalidateQueries({ queryKey: supplier ? supplierDocumentsKey : FISCAL_DOCUMENTS_KEY });
  }
  function refreshAfterPurchase() {
    refresh();
    void client.invalidateQueries({ queryKey: ['me'] });
    void client.invalidateQueries({ queryKey: delegationKey(supplier) });
  }

  async function save(grant: boolean) {
    if (busy || (grant && (!primaryGrant || !consent || !profileReady || !subscribed || !available))) return;
    setError(false);
    setBusy(true);
    try {
      if (!grant && issuer && (issuer.active || issuer.delegated)) {
        await WorkspaceSdiApi.revoke(supplier, issuer.profileId);
        refreshAfterPurchase();
      } else {
        const updated = await fiscalDelegationApi.save(supplier, grant);
        client.setQueryData(delegationKey(supplier), updated);
        refresh();
      }
      setConsent(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {!profileReady || !issuer ? <p>{t('eInvoice.saveFirst')}</p> : <>
        {subscribed && (
          <section className="space-y-2 rounded-xl border p-4">
            <h3 className="font-semibold">{t('workspaceSdi.usage')}</h3>
            <div className="flex flex-wrap justify-between gap-2 tabular-nums">
              <span>{t('workspaceSdi.used', { used: issuer.used, included: issuer.included, extra: issuer.extra })}</span>
              <strong>{t('workspaceSdi.remaining', { remaining: issuer.remaining })}</strong>
            </div>
            <Progress label={t('workspaceSdi.usage')} value={100 * issuer.used / (issuer.included + issuer.extra)}
              valueText={t('workspaceSdi.remaining', { remaining: issuer.remaining })} />
            {issuer.remaining <= 0 && <p className="text-sm text-muted-foreground">{t('workspaceSdi.exhausted')}</p>}
          </section>
        )}
        {available && primaryGrant && subscribed && <>
          <ChoiceCard type="checkbox" checked={consent} disabled={busy}
            onChange={event => setConsent(event.target.checked)} title={t('eInvoice.consent')} data-testid="fiscal-consent" />
          <Button type="button" className="min-h-11" disabled={!consent || busy} loading={busy} onClick={() => void save(true)}>{t('eInvoice.grant')}</Button>
        </>}
        {activationReady && delegated && <p className="text-muted-foreground">{t('workspaceSdi.connectHint')}</p>}
        {activationReady && <IssuerActivation issuer={issuer} supplier={supplier} sandbox={sandbox} onChanged={refreshAfterPurchase} />}
        {!available && <Alert variant="warning">{t('workspaceSdi.unavailable')}</Alert>}
        {available && <FiscalAddon supplier={supplier} issuerProfileId={issuer.profileId} onActivated={refreshAfterPurchase} />}
      </>}
      {date && <p>{t(state.delegated ? 'eInvoice.granted' : 'eInvoice.revoked', {
        date: formatRomeDateTime(date, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
      })}</p>}
      {(issuer?.active || delegated) && <Button type="button" className="min-h-11" variant="outline" onClick={() => setRevoking(true)} disabled={busy}>{t('eInvoice.revoke')}</Button>}
      {error && <Alert variant="danger">{t('eInvoice.saveError')}</Alert>}
      <ConfirmationDialog open={revoking} onOpenChange={setRevoking} title={t('eInvoice.revoke')}
        description={issuer ? t('workspaceSdi.revokeHint', { name: issuer.name, vat: issuer.vat }) : t('eInvoice.revokeHint')}
        confirmLabel={t('eInvoice.revoke')} isLoading={busy} onConfirm={() => save(false)} />
    </div>
  );
}

export function FiscalDelegationPanel({ supplier = false, profileReady = true, insideDocuments = false }: { supplier?: boolean; profileReady?: boolean; insideDocuments?: boolean }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const query = useFiscalDelegation(supplier);
  const service = useWorkspaceSdi(supplier);
  const { flags, sdiAccess } = useFeatureFlags();
  const checkChannel = !supplier && flags.sdiChannelChoice && service.data?.available === true;
  const channel = useSdiChannel(checkChannel);
  const ownChannel = checkChannel && channel.data?.channel === 'Own';
  const managedChannel = !checkChannel || (!channel.isError && channel.data?.channel === 'CasaZen');
  const [params] = useSearchParams();
  const checkout = !supplier && !insideDocuments ? params.get('sdiCheckout') : null;
  const [selectedId, setSelectedId] = useState(() => checkout ? params.get('issuerProfileId') ?? '' : '');
  const target = useRef<HTMLDivElement>(null);
  const loaded = query.isSuccess && service.isSuccess;
  const focusSection = !insideDocuments && (checkout !== null || params.get('section') === 'sdi');
  useEffect(() => {
    if (!loaded || !focusSection) return;
    target.current?.focus({ preventScroll: true });
    target.current?.scrollIntoView?.({ block: 'start' });
  }, [loaded, focusSection]);
  const state = query.data;
  if (query.isPending) return <SkeletonLine lines={3} label={t('eInvoice.title')} />;
  if (query.isError || !state) return <ErrorState title={t('eInvoice.loadError')} onRetry={() => void query.refetch()} />;

  const status = service.isError ? undefined : service.data;
  const issuers = status?.issuers ?? [];
  const issuer = issuers.find(item => item.profileId === selectedId) ?? issuers.find(item => !item.owner) ?? issuers[0];
  const subscribed = (supplier || sdiAccess !== false) && (insideDocuments && status ? issuers.some(item => item.included > 0)
    : issuer ? issuer.included > 0 : state.addonActive);
  if (insideDocuments && !subscribed) return null;
  const ready = (item: WorkspaceSdiIssuer) => item.active && item.delegated && item.included > 0 && item.remaining > 0 && (item.owner || state.canSubmit);
  const canSend = managedChannel && status?.available && profileReady && (insideDocuments ? issuers.some(ready) : issuer && ready(issuer));

  return (
    <PlainSection title={t('eInvoice.title')} data-testid="fiscal-delegation">
      <div ref={target} tabIndex={-1} className="scroll-mt-24 space-y-4 text-sm">
        {checkout === 'cancel' && <Alert variant="info">{t('workspaceSdi.cancelled')}</Alert>}
        {!insideDocuments && issuer && (issuers.length > 1 ? (
          <Field label={t('workspaceSdi.issuer')}>
            <select className="min-h-11 w-full rounded-md border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              value={issuer.profileId} onChange={event => setSelectedId(event.target.value)}>
              {issuers.map(item => <option key={item.profileId} value={item.profileId}>{item.name} · {item.vat}</option>)}
            </select>
          </Field>
        ) : <p className="break-words font-semibold">{issuer.name} · {issuer.vat}</p>)}
        {subscribed && <>
          <Alert variant={canSend && !status?.sandbox ? 'success' : 'info'} title={t('eInvoice.active')}>
            {t(canSend ? status?.sandbox ? 'workspaceSdi.test' : 'eInvoice.automatic' : 'eInvoice.manual')}
          </Alert>
          {ownChannel && <p>{t('workspaceSdi.own')}</p>}
          {checkChannel && channel.isError && <ErrorState title={t('billingWizard.sdi.channel.loadError')} onRetry={() => void channel.refetch()} />}
          {!supplier && (
            <div className="flex flex-wrap gap-3">
              <Button asChild className="h-auto min-h-11 whitespace-normal" variant="outline"><Link to={BILLING_SETUP_PATH}>{t('eInvoice.profile')}</Link></Button>
              {insideDocuments
                ? <Button asChild className="h-auto min-h-11 whitespace-normal" variant="outline"><Link to={ACCOUNT_BILLING_PATH + '?section=sdi'}>{t('eInvoice.manage')}</Link></Button>
                : <Button asChild className="min-h-11" variant="outline"><Link to={FISCAL_DOCUMENTS_PATH}>{t('eInvoice.documents')}</Link></Button>}
            </div>
          )}
        </>}
        {service.isPending ? <SkeletonLine lines={2} label={t('workspaceSdi.issuer')} />
          : !status ? <ErrorState title={t('eInvoice.loadError')} onRetry={() => void service.refetch()} />
          : !subscribed && !insideDocuments && !supplier ? (
            issuer ? <FiscalAddon key={issuer.profileId} issuerProfileId={issuer.profileId} supplier={false} onActivated={() => {
              void client.invalidateQueries({ queryKey: ['me'] });
              void client.invalidateQueries({ queryKey: workspaceSdiKey(false) });
              void client.invalidateQueries({ queryKey: delegationKey(false) });
            }} /> : <Button asChild variant="outline"><Link to={BILLING_SETUP_PATH}>{t('eInvoice.profile')}</Link></Button>
          ) : !insideDocuments && <DelegationControls key={JSON.stringify([issuer?.profileId, issuer?.vat, status.sandbox, profileReady])}
            supplier={supplier} issuer={issuer} state={state} available={status.available} sandbox={status.sandbox} profileReady={profileReady} />}
        {subscribed && <p className="text-muted-foreground">{t('eInvoice.platform')}</p>}
      </div>
    </PlainSection>
  );
}

export function HostFiscalDelegation() {
  const { contexts } = useWorkspace();
  const { flags, offerSdi } = useFeatureFlags();
  if (!flags.fiscalDocumentIssuance || (!flags.sdiSubmission && !offerSdi)) return null;
  if (!contexts.some(ctx => ctx.contextKey === 'short-rent' && ctx.permissions.includes('payment.read'))) return null;
  return <FiscalDelegationPanel />;
}
