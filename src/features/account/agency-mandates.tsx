import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/select';
import { Field } from '@/components/ui/field';
import { OwnerMandateSection } from '@/features/owners/components/owner-mandate-form';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { useFiscalProfiles, useMandateOwnerships, useOwnerNames } from '@/queries/use-owner-accounting';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { addDays, todayInRome } from '@/lib/stay-dates';

export function AgencyMandates() {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState('');
  const [target, setTarget] = useState('');
  const { date } = useOwnerFormat();
  const owners = useOwnerNames();
  const ownerId = owners.data?.find((row) => row.id === chosen)?.id;
  const profiles = useFiscalProfiles(ownerId);
  const scopes = useMandateOwnerships(ownerId);
  const ownership = scopes.data?.find((scope) => scope.id === target);
  const today = todayInRome();
  const current = profiles.data?.find((p) => p.validFrom <= today && (!p.validTo || p.validTo >= today)) ?? profiles.data?.[0];

  if (owners.isError) return <OwnerAccountingError title={t('ownerMandate.loadError')} error={owners.error} onRetry={() => void owners.refetch()} />;
  if (!owners.data) return <p role="status">{t('ownerMandate.loading')}</p>;
  if (!owners.data.length) return <p>{t('ownerMandate.clause.empty')}</p>;

  return (
    <div className="space-y-5">
      <Field label={t('ownerMandate.clause.owner')}>
        <Select value={ownerId ?? ''} onChange={(event) => { setChosen(event.target.value); setTarget(''); }} data-testid="mandate-owner">
          <option value="">{t('ownerMandate.clause.choose')}</option>
          {owners.data.map((owner) => (
            <option key={owner.id} value={owner.id}>{owner.firstName} {owner.lastName} · {owner.id.slice(0, 8)}</option>
          ))}
        </Select>
      </Field>
      {ownerId && scopes.isError && <OwnerAccountingError title={t('ownerMandate.loadError')} error={scopes.error} onRetry={() => void scopes.refetch()} />}
      {ownerId && !scopes.isError && !scopes.data && <p role="status">{t('ownerMandate.loading')}</p>}
      {ownerId && !scopes.isError && scopes.data && <>
        <Field label={t('ownerMandate.scope.label')} hint={t(ownership ? 'ownerMandate.scope.priority' : 'ownerMandate.scope.fallback')}>
          <Select value={target} onChange={(event) => setTarget(event.target.value)} data-testid="mandate-ownership">
            <option value="">{t('ownerMandate.scope.general')}</option>
            {scopes.data.map((scope) => (
              <option key={scope.id} value={scope.id}>
                {scope.propertyName} · {scope.sharePercent}% · {date(scope.start)}{scope.endExclusive ? ' – ' + date(addDays(scope.endExclusive, -1)) : ''} · {scope.id.slice(0, 8)}
              </option>
            ))}
          </Select>
        </Field>
        {target && !ownership ? <p role="alert">{t('ownerMandate.scope.unavailable')}</p> : profiles.isError
          ? <OwnerAccountingError title={t('ownerMandate.loadError')} error={profiles.error} onRetry={() => void profiles.refetch()} />
          : profiles.data
            ? <OwnerMandateSection key={ownerId + target} ownerId={ownerId} ownership={ownership} currency={current?.settlementCurrency ?? null} canManage={!current?.masked} />
            : <p role="status">{t('ownerMandate.loading')}</p>}
      </>}
    </div>
  );
}
