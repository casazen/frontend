import { useRef, useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Network, PenLine } from 'lucide-react';
import { CasaZenMark } from '@/components/brand/casazen-mark';
import { ChoiceRow } from '@/components/shared/choice-row';
import { BrandLogo } from '@/components/shared/brand-logo';
import { SettingsCard } from '@/components/shared/settings-card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { istatAreaText } from '@/features/compliance/lib/istat-area';
import { delegationTextKey } from '@/features/compliance/sender-wizard/sender-wizard-model';
import { DirectPortalActivation } from '@/features/properties/components/direct-portal-activation';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { getProblemMessage } from '@/lib/api-errors';
import { useDirectRoutes, type DirectRoutes, type DirectService } from '@/queries/use-direct-routes';
import { useProperties } from '@/queries/use-properties';
import { senderSwitchKey, useSender, useSwitchSender } from '@/queries/use-property-sender';
import type { ExpectedPropertySenders, PropertySender } from '@/types';
import type { ComplianceSenderType } from '@/types/checkin-wizard.types';

const options = ['Manual', 'CasaZen', 'ChannelManager'] as const;
const services = ['alloggiati', 'istat'] as const;

export function InstitutionalSenderSettings({ canWrite }: { canWrite: boolean }) {
  const { t } = useTranslation();
  const properties = useProperties({ mode: 'short' });
  const [selectedId, setSelectedId] = useState('');
  const homes = properties.data?.filter(p => p.country === 'IT') ?? [];
  const selected = homes.find(p => p.id === selectedId) ?? homes[0];
  const changing = useIsMutating({ mutationKey: senderSwitchKey(selected?.id ?? '') }) > 0;
  return (
    <section aria-label={t('senderSettings.title')} className="space-y-4">
      {properties.isPending ? <p role="status">{t('senderSettings.loading')}</p> : properties.isError ? (
        <p role="alert">{t('senderSettings.listError')} <Button variant="ghost" onClick={() => void properties.refetch()}>{t('questuraCredentials.retry')}</Button></p>
      ) : homes.length === 0 ? <p>{t('senderSettings.empty')}</p> : (
        <label className="block space-y-1 text-sm font-medium">
          <span>{t('senderSettings.property')}</span>
          <Select disabled={changing} value={selected?.id ?? ''} onChange={event => setSelectedId(event.target.value)}>
            {homes.map(p => <option key={p.id} value={p.id}>{p.shortCode ? `${p.shortCode} · ${p.name}` : p.name}</option>)}
          </Select>
        </label>
      )}
      {selected && properties.isSuccess && <PropertyRouting key={selected.id} propertyId={selected.id} propertyName={selected.name} canWrite={canWrite} changing={changing} />}
    </section>
  );
}

function SenderName({ sender }: { sender: ComplianceSenderType }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5">
      {sender === 'CasaZen' ? <CasaZenMark size={16} /> : sender === 'Manual' ? <PenLine aria-hidden="true" className="size-4 text-foreground/60" /> : <Network aria-hidden="true" className="size-4 text-foreground/60" />}
      {t(`senderSettings.${sender}`)}
    </span>
  );
}

function PropertyRouting({ propertyId, propertyName, canWrite, changing }: { propertyId: string; propertyName: string; canWrite: boolean; changing: boolean }) {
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
      <SettingsCard title={t('senderSettings.current')}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm" aria-live="polite">
        <dt>{t('connectionHealth.topic.Alloggiati')}</dt><dd><SenderName sender={read.sender} /></dd>
        <dt>{t('connectionHealth.topic.Istat')}</dt><dd><SenderName sender={read.istatSender} /></dd>
      </dl>
      <Link to={propertyTabPath(propertyId, 'documents')} className="inline-block text-sm font-medium text-primary-text underline">{t('senderSettings.credentials')}</Link>
      </SettingsCard>
      {canWrite && <SenderForm key={[read.sender, read.istatSender, read.lastChangedAt, read.delegationTextVersion,
        routes.data.effectiveFrom.alloggiati, routes.data.effectiveFrom.istat].join('/')}
        read={read} routes={routes.data} propertyName={propertyName} changing={changing} onRefresh={() => { void sender.refetch(); void routes.refetch(); }} />}
    </>
  );
}

function SenderForm({ read, routes, propertyName, changing, onRefresh }: {
  read: PropertySender; routes: DirectRoutes; propertyName: string; changing: boolean; onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<PropertySender['sender'] | ''>('');
  const modeControl = useRef<HTMLInputElement>(null);
  const [service, setService] = useState<DirectService | null>(null);
  const policeOption = useRef<HTMLInputElement>(null);
  const istatOption = useRef<HTMLInputElement>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [consent, setConsent] = useState(false);
  const save = useSwitchSender(read.propertyId);
  const expected = { alloggiati: read.sender, istat: read.istatSender };
  const delegationKey = delegationTextKey(read.delegationTextVersion);
  const needsConsent = choice === 'ChannelManager' && !read.delegationAccepted;
  const alreadySelected = choice === read.sender && choice === read.istatSender && read.source === 'Stored';
  const directAvailable = service === 'alloggiati' ? routes.alloggiatiAvailable : routes.istatAvailable;
  const serviceActive = service && routes.effectiveFrom[service];
  const directAfter: ExpectedPropertySenders = {
    alloggiati: service === 'alloggiati' || routes.effectiveFrom.alloggiati ? 'CasaZen' : 'Manual',
    istat: service === 'istat' || routes.effectiveFrom.istat ? 'CasaZen' : 'Manual',
  };
  return (
    <SettingsCard title={t('senderSettings.change')}>
    <fieldset className="space-y-3" disabled={changing || save.isPending}>
      <legend className="sr-only">{t('senderSettings.change')}</legend>
      <div className="grid gap-2">
        {options.map(mode => <ChoiceRow key={mode} name={`sender-${read.propertyId}`} checked={choice === mode}
          title={t(`senderSettings.${mode}`)} description={t(`senderSettings.hint.${mode}`)} onChange={event => {
            modeControl.current = event.currentTarget;
            setChoice(mode); setService(null); setConfirmed(false); setConsent(false); save.reset();
          }} />)}
      </div>
      {choice === 'CasaZen' && (
        <fieldset className="space-y-3 rounded-md border p-3">
          <legend className="px-1 font-medium">{t('senderSettings.whichService')}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {services.map(portal => <label key={portal} className="flex min-h-11 items-center gap-2">
              <input ref={portal === 'alloggiati' ? policeOption : istatOption} type="radio" name={`portal-${read.propertyId}`}
                checked={service === portal} onChange={() => setService(portal)} />
              {portal === 'istat' ? <BrandLogo brand="Ross1000" variant="chip" /> : null}
              {t(portal === 'alloggiati' ? 'connectionHealth.topic.Alloggiati' : 'institutionalPortals.ross1000')}
            </label>)}
          </div>
          {service === 'alloggiati' && directAvailable && !serviceActive && <p className="text-sm">{t('senderSettings.policeActivation')}</p>}
          {service === 'istat' && directAvailable && <p className="text-sm">{t('senderSettings.istatCredentialsStatus')}</p>}
          {service && (serviceActive || directAvailable
            ? <DirectPortalActivation key={service} propertyId={read.propertyId} service={service} routes={routes} canWrite
                expectedSenders={expected} onRefresh={onRefresh} onCancel={() => {
                  setService(null);
                  (service === 'alloggiati' ? policeOption : istatOption).current?.focus();
                }}
                review={<SenderReview propertyName={propertyName} before={expected} after={directAfter} />} />
            : <p className="text-sm">{t(service === 'alloggiati' ? 'senderSettings.policeUnavailable' : istatAreaText(routes.istatArea?.status) ?? 'senderSettings.istatUnavailable')}</p>)}
        </fieldset>
      )}
      {(choice === 'Manual' || choice === 'ChannelManager') && (
        alreadySelected ? <p role="status">{t('senderSettings.alreadySelected')}</p> :
          choice === 'ChannelManager' && !read.channelManagerAvailable ? <p>{t('senderSettings.octorateUnavailable')}</p> : <>
            <p className="text-sm">{t(choice === 'Manual' ? 'senderSettings.manualHint' : 'senderSettings.octorateHint')}</p>
            <SenderReview propertyName={propertyName} before={expected} after={{ alloggiati: choice, istat: choice }} />
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
              {t('senderSettings.confirm')}</label>
            {needsConsent && (delegationKey ? <>
              <p className="whitespace-pre-line text-sm">{t(delegationKey)}</p>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                {t('compliance.sender.delegation.consent')}</label>
            </> : <p role="alert">{t('compliance.sender.delegation.unknownVersion')}</p>)}
            <div className="flex flex-wrap gap-2">
              <Button className="h-auto min-h-11 whitespace-normal" loading={save.isPending}
                disabled={!confirmed || (needsConsent && (!consent || !delegationKey))} onClick={() => save.mutate({
                  sender: choice, expectedSenders: expected, confirmed, delegationConsent: needsConsent && consent,
                  ...(needsConsent && { delegationTextVersion: read.delegationTextVersion }),
                })}>{t(choice === 'Manual' ? 'senderSettings.saveManual' : 'senderSettings.saveOctorate')}</Button>
              <Button variant="ghost" onClick={() => {
                setChoice(''); setConsent(false); setConfirmed(false); save.reset(); modeControl.current?.focus();
              }}>{t('questuraCredentials.cancel')}</Button>
            </div>
            {save.isError && <p role="alert">{getProblemMessage(save.error, t) ?? t('senderSettings.saveError')}{' '}
              <Button variant="ghost" onClick={onRefresh}>{t('questuraCredentials.retry')}</Button></p>}
          </>
      )}
    </fieldset>
    </SettingsCard>
  );
}

function SenderReview({ propertyName, before, after }: {
  propertyName: string; before: ExpectedPropertySenders; after: ExpectedPropertySenders;
}) {
  const { t } = useTranslation();
  return (
    <table className="w-full table-fixed text-left text-sm">
      <caption className="pb-2 text-left font-semibold">{t('senderSettings.review', { property: propertyName })}</caption>
      <thead><tr className="border-b text-muted-foreground">
        <th scope="col" className="w-2/5 py-2">{t('senderSettings.service')}</th>
        <th scope="col" className="py-2">{t('senderSettings.before')}</th>
        <th scope="col" className="py-2">{t('senderSettings.after')}</th>
      </tr></thead>
      <tbody>{services.map(portal => (
        <tr key={portal} className="border-b">
          <th scope="row" className="py-2 pr-2 font-medium">{t(portal === 'alloggiati' ? 'connectionHealth.topic.Alloggiati' : 'connectionHealth.topic.Istat')}</th>
          <td className="py-2"><SenderName sender={before[portal]} /></td>
          <td className="py-2 font-semibold"><SenderName sender={after[portal]} /></td>
        </tr>
      ))}</tbody>
    </table>
  );
}
