import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { delegationTextKey } from '@/features/compliance/sender-wizard/sender-wizard-model';
import { senderSwitchKey, useTestConnection } from '@/queries/use-property-sender';
import { getProblemCode } from '@/lib/api-errors';
import { directRoutesKey, directRoutesPath, type DirectService, type DirectRoutes } from '@/queries/use-direct-routes';
import type { ExpectedPropertySenders } from '@/types';

export function DirectPortalActivation({ propertyId, service, routes, canWrite, expectedSenders, review, onCancel, onRefresh, settingsSwitch }: {
  propertyId: string; service: DirectService; routes: DirectRoutes; canWrite: boolean; expectedSenders?: ExpectedPropertySenders;
  settingsSwitch?: boolean; review?: ReactNode; onCancel?: () => void; onRefresh?: () => void;
}) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const verify = useTestConnection(propertyId);
  const [confirming, setConfirming] = useState(false);
  const [reconciled, setReconciled] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [consentVersion, setConsentVersion] = useState('');
  const consentKey = delegationTextKey(routes.delegationVersion);
  const needsConsent = service === 'alloggiati';
  const mutation = useMutation({
    mutationKey: senderSwitchKey(propertyId),
    mutationFn: () => ApiClient.put<DirectRoutes>(`${directRoutesPath(propertyId)}/${service}`, {
      ...(expectedSenders && { expectedSenders }),
      previousSendersDisabled: disabled, periodReconciled: reconciled, delegationVersion: needsConsent ? consentVersion : null,
    }),
    onSuccess: (value) => {
      setConfirming(false);
      cache.setQueryData(directRoutesKey(propertyId), value);
      return cache.invalidateQueries({ predicate: (query) => query.queryKey.includes(propertyId) });
    },
  });
  const date = routes.effectiveFrom[service];
  if (date) return <div className="space-y-2">
    {settingsSwitch && <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span aria-hidden="true" className="flex h-6 w-10 items-center justify-end rounded-full bg-primary px-1"><span className="size-4 rounded-full bg-primary-foreground" /></span>
      {t('accountSettings.portals.active')}
    </span>}
    <p className="font-medium" role="status">{t('institutionalPortals.directSince', { date })}</p>
    {needsConsent && canWrite && routes.alloggiatiAvailable && (
      <Button variant="outline" disabled={verify.isPending} onClick={() => verify.mutate()}>{t('institutionalPortals.verifyAccount')}</Button>
    )}
    {verify.data && <p role="status">{t(verify.data.outcome === 'Verified' ? 'institutionalPortals.accountVerified' : 'institutionalPortals.verifyFailed')}</p>}
    {verify.isError && <p role="alert">{t('institutionalPortals.verifyFailed')}</p>}
  </div>;
  if (!canWrite || !(service === 'istat' ? routes.istatAvailable : routes.alloggiatiAvailable)) return null;
  const code = isAxiosError(mutation.error) ? getProblemCode(mutation.error.response?.data) : undefined;
  return (
    <div className="space-y-3 border-t pt-3">
      {!review && !confirming ? <Button variant={settingsSwitch ? 'ghost' : 'outline'} onClick={() => setConfirming(true)}>
        {settingsSwitch && <span aria-hidden="true" className="flex h-6 w-10 items-center rounded-full bg-muted-foreground px-1"><span className="size-4 rounded-full bg-background" /></span>}
        {t(settingsSwitch ? 'accountSettings.portals.enable' : 'institutionalPortals.chooseDirect')}
      </Button> : (
        <fieldset className="space-y-3" disabled={mutation.isPending}>
          <legend className="font-semibold">{t('institutionalPortals.cutoverTitle')}</legend>
          {review ?? <p className="text-sm">{t('institutionalPortals.cutoverHint')}</p>}
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={disabled} onChange={e => setDisabled(e.target.checked)} />{t('institutionalPortals.disabled')}</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={reconciled} onChange={e => setReconciled(e.target.checked)} />{t('institutionalPortals.reconciled')}</label>
          {needsConsent && consentKey && <>
            <p className="text-sm">{t(consentKey)}</p>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={consentVersion === routes.delegationVersion}
              onChange={e => setConsentVersion(e.target.checked ? routes.delegationVersion : '')} />{t('compliance.sender.delegation.consent')}</label>
          </>}
          {needsConsent && !consentKey && <p role="alert">{t('compliance.sender.delegation.unknownVersion')}</p>}
          <div className="flex flex-wrap gap-2">
            <Button className="h-auto min-h-11 whitespace-normal" loading={mutation.isPending} disabled={!disabled || !reconciled || (needsConsent && (!consentKey || consentVersion !== routes.delegationVersion)) || mutation.isPending} onClick={() => mutation.mutate()}>{review ? t(service === 'alloggiati' ? 'senderSettings.activatePolice' : 'senderSettings.activateIstat') : t('institutionalPortals.activate')}</Button>
            <Button variant="ghost" onClick={() => { setConfirming(false); setDisabled(false); setReconciled(false); setConsentVersion(''); mutation.reset(); onCancel?.(); }}>{t('questuraCredentials.cancel')}</Button>
          </div>
          {mutation.isError && <p role="alert">
            {t(code === 'sender_changed_concurrently' ? 'senderSettings.stale' : code === 'direct_sender_busy' ? 'senderSettings.busy' :
              code === 'alloggiati_delegation_required' ? 'institutionalPortals.delegation' : 'institutionalPortals.activationFailed')}
            {code === 'sender_changed_concurrently' && onRefresh && <Button variant="ghost" onClick={onRefresh}>{t('senderSettings.refresh')}</Button>}
          </p>}
        </fieldset>
      )}
    </div>
  );
}
