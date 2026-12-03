import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { delegationTextKey } from '@/features/compliance/sender-wizard/sender-wizard-model';
import { DirectPortalActivation } from '@/features/properties/components/direct-portal-activation';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { getProblemMessage } from '@/lib/api-errors';
import { useDirectRoutes, type DirectRoutes } from '@/queries/use-direct-routes';
import { useProperties } from '@/queries/use-properties';
import { useSender, useSwitchSender } from '@/queries/use-property-sender';
import type { PropertySender } from '@/types';

const options = ['Manual', 'CasaZen', 'ChannelManager'] as const;
const services = ['alloggiati', 'istat'] as const;

export function InstitutionalSenderSettings({ canWrite }: { canWrite: boolean }) {
  const { t } = useTranslation();
  const properties = useProperties({ mode: 'short' });
  const [selectedId, setSelectedId] = useState('');
  const homes = properties.data?.filter(p => p.country === 'IT') ?? [];
  const selected = homes.find(p => p.id === selectedId) ?? (homes.length === 1 ? homes[0] : undefined);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="my-5 space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <h2 id={titleId} className="text-lg font-semibold">{t('senderSettings.title')}</h2>
      {properties.isPending ? <p role="status">{t('senderSettings.loading')}</p> : properties.isError ? (
        <p role="alert">{t('senderSettings.listError')} <Button variant="ghost" onClick={() => void properties.refetch()}>{t('questuraCredentials.retry')}</Button></p>
      ) : homes.length === 0 ? <p>{t('senderSettings.empty')}</p> : (
        <label className="block space-y-1 text-sm font-medium">
          <span>{t('senderSettings.property')}</span>
          <Select value={selected?.id ?? ''} onChange={event => setSelectedId(event.target.value)}>
            <option value="" disabled>{t('senderSettings.pickProperty')}</option>
            {homes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </label>
      )}
      {selected && properties.isSuccess && <PropertyRouting key={selected.id} propertyId={selected.id} canWrite={canWrite} />}
    </section>
  );
}

function PropertyRouting({ propertyId, canWrite }: { propertyId: string; canWrite: boolean }) {
  const { t } = useTranslation();
  const sender = useSender(propertyId);
  const routes = useDirectRoutes(propertyId);
  if (sender.isError || routes.isError || sender.data === null) return (
    <p role="alert">{t('institutionalPortals.routeError')} <Button variant="ghost" onClick={() => {
      void sender.refetch(); void routes.refetch();
    }}>{t('questuraCredentials.retry')}</Button></p>
  );
  if (!sender.data || !routes.data) return <p role="status">{t('senderSettings.loading')}</p>;
  const read = sender.data;
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm" aria-live="polite">
        <dt>{t('connectionHealth.topic.Alloggiati')}</dt><dd>{t(`senderSettings.${read.sender}`)}</dd>
        <dt>{t('connectionHealth.topic.Istat')}</dt><dd>{t(`senderSettings.${read.istatSender}`)}</dd>
      </dl>
      {canWrite && <SenderForm key={[read.sender, read.istatSender, read.lastChangedAt, read.delegationTextVersion,
        routes.data.effectiveFrom.alloggiati, routes.data.effectiveFrom.istat].join('/')}
        read={read} routes={routes.data} onRefresh={() => { void sender.refetch(); void routes.refetch(); }} />}
      <Link to={propertyTabPath(propertyId, 'documents')} className="inline-block text-sm underline">{t('senderSettings.credentials')}</Link>
    </>
  );
}

function SenderForm({ read, routes, onRefresh }: { read: PropertySender; routes: DirectRoutes; onRefresh: () => void }) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<PropertySender['sender'] | ''>('');
  const [confirmed, setConfirmed] = useState(false);
  const [consent, setConsent] = useState(false);
  const save = useSwitchSender(read.propertyId);
  const expected = { alloggiati: read.sender, istat: read.istatSender };
  const delegationKey = delegationTextKey(read.delegationTextVersion);
  const needsConsent = choice === 'ChannelManager' && !read.delegationAccepted;
  const alreadySelected = choice === read.sender && choice === read.istatSender && read.source === 'Stored';
  return (
    <fieldset className="space-y-3" disabled={save.isPending}>
      <legend className="mb-1 text-sm font-medium">{t('senderSettings.change')}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map(mode => <label key={mode} className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`sender-${read.propertyId}`} checked={choice === mode} onChange={() => {
            setChoice(mode); setConfirmed(false); setConsent(false); save.reset();
          }} />
          {t(`senderSettings.${mode}`)}
        </label>)}
      </div>
      {choice === 'CasaZen' && services.map(service => (
        <div key={service} className="space-y-2 rounded-md border p-3">
          <h3 className="font-medium">{t(service === 'alloggiati' ? 'connectionHealth.topic.Alloggiati' : 'institutionalPortals.ross1000')}</h3>
          {routes.effectiveFrom[service] || (service === 'alloggiati' ? routes.alloggiatiAvailable : routes.istatAvailable)
            ? <DirectPortalActivation propertyId={read.propertyId} service={service} routes={routes} canWrite expectedSenders={expected} />
            : <p className="text-sm">{t(service === 'alloggiati' ? 'senderSettings.policeUnavailable' : 'senderSettings.istatUnavailable')}</p>}
        </div>
      ))}
      {(choice === 'Manual' || choice === 'ChannelManager') && (
        alreadySelected ? <p role="status">{t('senderSettings.alreadySelected')}</p> :
          choice === 'ChannelManager' && !read.channelManagerAvailable ? <p>{t('senderSettings.octorateUnavailable')}</p> : <>
            <p className="text-sm">{t(choice === 'Manual' ? 'senderSettings.manualHint' : 'senderSettings.octorateHint')}</p>
            <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
              {t('senderSettings.confirm')}</label>
            {needsConsent && (delegationKey ? <>
              <p className="whitespace-pre-line text-sm">{t(delegationKey)}</p>
              <label className="flex items-start gap-2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                {t('compliance.sender.delegation.consent')}</label>
            </> : <p role="alert">{t('compliance.sender.delegation.unknownVersion')}</p>)}
            <Button disabled={!confirmed || (needsConsent && (!consent || !delegationKey))} onClick={() => save.mutate({
              sender: choice, expectedSenders: expected, confirmed, delegationConsent: needsConsent && consent,
              ...(needsConsent && { delegationTextVersion: read.delegationTextVersion }),
            })}>{t('senderSettings.save')}</Button>
            {save.isError && <p role="alert">{getProblemMessage(save.error, t) ?? t('senderSettings.saveError')}{' '}
              <Button variant="ghost" onClick={onRefresh}>{t('questuraCredentials.retry')}</Button></p>}
          </>
      )}
    </fieldset>
  );
}
