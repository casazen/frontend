import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { isAxiosError } from 'axios';
import { propertyPreparationApi, type PreparationRow } from '@/api/property-activation.api';
import { Button } from '@/components/ui/button';
import { AuthTokenUnavailableError, getHttpStatus, getProblemCode, translateErrorCode, UnexpectedApiResponseError } from '@/lib/api-errors';
import { isHttpsAddress } from '@/lib/onboarding-panel';
import { hasStaffOctorateCallback, rememberStaffConsentAgency, takeStaffOctorateCallback } from './staff-octorate-callback';

function consentProblem(error: unknown, t: TFunction) {
  const data = isAxiosError(error) ? error.response?.data : undefined;
  const code = getProblemCode(data);
  if (code === 'octorate_managed_consent_refused') {
    const detail = [
      typeof data.accommodationId === 'string' && /^[\w-]{1,64}$/.test(data.accommodationId)
        ? t('activationStaff.externalIdValue', { id: data.accommodationId }) : undefined,
      Number.isInteger(data.upstreamStatus) && data.upstreamStatus >= 400 && data.upstreamStatus <= 599
        ? `HTTP ${data.upstreamStatus}` : undefined,
      typeof data.upstreamType === 'string' && /^[\w.-]{1,80}$/.test(data.upstreamType) ? data.upstreamType : undefined,
    ].filter(Boolean).join(' · ');
    return [t('activationStaff.consent.refused'), detail].filter(Boolean).join(' ');
  }
  const known = translateErrorCode(code, t);
  if (known) return known;
  if (error instanceof AuthTokenUnavailableError || getHttpStatus(error) === 401) return t('apiErrors.sessionExpired');
  if (getHttpStatus(error) === 403) return t('apiErrors.forbidden');
  return t('activationStaff.consent.failed');
}

type ConsentOutcome = { orgId?: string; error: boolean; text: string };

export function StaffOctorateConsent({ rows }: { rows: PreparationRow[] }) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const [returning] = useState(hasStaffOctorateCallback);
  const [outcome, setOutcome] = useState<ConsentOutcome | null>(null);
  const exchange = useRef<Promise<ConsentOutcome> | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const start = useMutation({
    mutationFn: async (orgId: string) => {
      const { authorizationUrl } = await propertyPreparationApi.startConsent(orgId);
      if (!isHttpsAddress(authorizationUrl)) throw new Error();
      rememberStaffConsentAgency(orgId);
      window.location.assign(authorizationUrl);
    },
  });
  useEffect(() => {
    const callback = takeStaffOctorateCallback();
    if (callback) {
      exchange.current = (async (): Promise<ConsentOutcome> => {
        const { orgId } = callback;
        if (callback.kind === 'invalid') return { orgId, error: true, text: t('activationStaff.consent.invalid') };
        if (callback.kind === 'refused') return { orgId, error: true, text: t('activationStaff.consent.cancelled') };
        try {
          const result = await propertyPreparationApi.completeConsent(callback.orgId, callback.code, callback.state);
          if (!Number.isSafeInteger(result?.verifiedCount) || result.verifiedCount < 1) {
            throw new UnexpectedApiResponseError('octorate-preparation/consent/complete');
          }
          await cache.invalidateQueries({ queryKey: ['property-preparation'] });
          return { orgId, error: false, text: t('activationStaff.consent.verified', { count: result.verifiedCount }) };
        } catch (error) {
          return { orgId, error: true, text: consentProblem(error, t) };
        }
      })();
    }
    let mounted = true;
    void exchange.current?.then(result => { if (mounted) setOutcome(result); });
    return () => { mounted = false; };
  }, [cache, t]);

  useEffect(() => {
    if (outcome) feedback.current?.focus();
  }, [outcome]);
  const checking = returning && !outcome;

  const agencies = new Map<string, { name: string; properties: Map<string, PreparationRow> }>();
  for (const row of rows) {
    if (!row.canAuthorizeManagedConsent || !row.accommodationId) continue;
    const agency = agencies.get(row.orgId) ?? { name: row.organizationName || row.orgId, properties: new Map<string, PreparationRow>() };
    const previous = agency.properties.get(row.accommodationId);
    if (!previous || row.updatedAt >= previous.updatedAt) agency.properties.set(row.accommodationId, row);
    agencies.set(row.orgId, agency);
  }
  const completedAgency = outcome?.orgId ? agencies.get(outcome.orgId)?.name : undefined;

  return (
    <>
      {checking && <p role="status">{t('activationStaff.consent.checking')}</p>}
      {outcome && <p ref={feedback} tabIndex={-1} role={outcome.error ? 'alert' : 'status'} className="rounded-lg border p-3">
        {completedAgency && <strong className="block">{completedAgency}</strong>}
        <span>{outcome.text}</span>
      </p>}
      {agencies.size === 0 && !checking && !outcome && <p className="text-sm text-muted-foreground">{t('activationStaff.consent.empty')}</p>}
      {[...agencies].map(([orgId, { name, properties }]) => {
        const verified = [...properties.values()].every(row => row.status === 'Ready' || (
          row.accommodationVerifiedAt && row.lastFailedOperation !== 'RefreshPropertyToken' && row.lastFailedOperation !== 'ReadAccommodation'
        ));
        const action = (
          <Button type="button" variant="ink" size="sm" className="h-auto min-h-9 whitespace-normal max-md:min-h-12 max-md:w-full" disabled={checking || start.isPending}
            loading={start.isPending && start.variables === orgId} onClick={() => start.mutate(orgId)}>
            <KeyRound className="size-4" aria-hidden="true" />{t(verified ? 'activationStaff.consent.renew' : 'activationStaff.consent.authorize')}
          </Button>
        );
        return (
          <section key={orgId} aria-label={name} className="min-w-0 space-y-2 border-t pt-3 first:border-t-0 first:pt-0">
            <h4 className="break-words text-sm font-semibold">{name}</h4>
            <p className="text-[13px]">{t(verified ? 'activationStaff.consent.accessVerified' : 'activationStaff.consent.help', { name })}</p>
            <details className="text-xs text-muted-foreground">
              <summary className="w-fit cursor-pointer py-1 pointer-coarse:py-3">{t('activationStaff.consent.recent', { count: properties.size })}</summary>
              <ul className="space-y-1 py-1">
                {[...properties].map(([id, row]) => <li key={id} className="break-words">
                  {row.propertyName} · {t('activationStaff.externalIdValue', { id })}
                </li>)}
              </ul>
            </details>
            {verified ? (
              <details className="text-sm">
                <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center justify-center rounded-md border border-input bg-card px-3 py-1.5 text-center text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 max-md:min-h-12 max-md:w-full [&::-webkit-details-marker]:hidden">{t('activationStaff.consent.manage')}</summary>
                <p className="py-2 text-[13px] text-muted-foreground">{t('activationStaff.consent.help', { name })}</p>
                {action}
              </details>
            ) : action}
            {start.isError && start.variables === orgId && <p role="alert" className="text-sm">{consentProblem(start.error, t)}</p>}
          </section>
        );
      })}
    </>
  );
}
