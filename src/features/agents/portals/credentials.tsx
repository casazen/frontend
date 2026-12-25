import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { Button } from '@/components/ui/button';
import { useSendPortalSecret } from '@/queries/agents.queries';
import type { AgentPortal, AgentPortalInput, AgentPortalSites } from '@/types/agents.types';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays } from '../components/agent-panel';
import { LINK_BUTTON } from '../components/agent-looks';
import { AccessField, AgreeBox, SendProblem } from './portal-fields';
import { StageTitle } from './portal-frame';
import { credentialKindOf, type SiteChoice } from './portal-model';
import { usePortalWords } from './use-portal-words';

interface CredentialsProps {
  choice: SiteChoice;
  sites: AgentPortalSites;
  onAskOffice?: () => void;
  /** The site also lets the person in by themselves: nobody has to leave a password here. */
  onEnter?: () => void;
  busy?: boolean;
  onSaved: (portal: AgentPortal) => void;
  onLater: () => void;
}

/** One question: the access that the site gives. Which site, which homes and which works are already known. */
export function Credentials({ choice, sites, onAskOffice, onEnter, busy = false, onSaved, onLater }: CredentialsProps) {
  const { t } = useTranslation();
  const { where } = usePortalWords();
  const id = useId();
  const { site, homes, portal } = choice;
  const kind = credentialKindOf(site) ?? 'password';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpSecret, setOtpSecret] = useState('');
  const [agreed, setAgreed] = useState(false);
  const send = useSendPortalSecret((access: AgentPortalInput) =>
    (portal ? agentsApi.portals.update(portal.id, access) : agentsApi.portals.create({ portalKey: site.key, propertyIds: homes.map((home) => home.id), ...access })));
  const waiting = send.busy || busy;
  const withCodes = kind !== 'password';
  const ready = Boolean(username.trim() && password && (kind !== 'otpApp' || otpSecret.trim()) && (!withCodes || agreed));
  const place = where(site);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const access: AgentPortalInput = {
      accessKind: kind, username: username.trim(), password,
      ...(kind === 'otpApp' ? { otpSecret: otpSecret.trim() } : {}),
      ...(withCodes ? { consentTextVersion: sites.consents.codes.version } : {}),
    };
    setPassword('');
    setOtpSecret('');
    const saved = await send.run(access);
    if (saved) onSaved(saved);
  }

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="space-y-5" data-testid="agent-portal-credentials">
      <StageTitle>{site.name}</StageTitle>
      <CasaZenSays>
        {portal ? t('agents.portals.connect.arrived')
          : place ? t('agents.portals.connect.askRegion', { count: homes.length, where: place })
            : t('agents.portals.connect.askSite', { count: homes.length })}
      </CasaZenSays>
      <SendProblem error={send.error} />
      <AccessField kind="username" label={t('agents.portals.field.username')} value={username} onChange={setUsername} disabled={waiting} />
      <AccessField kind="password" label={t('agents.portals.field.password')} value={password} onChange={setPassword} disabled={waiting} />
      {kind === 'otpApp' ? <AccessField kind="key" label={t('agents.portals.field.key')} hint={t('agents.portals.field.keyHint')} value={otpSecret} onChange={setOtpSecret} disabled={waiting} /> : null}
      {withCodes ? <AgreeBox title={sites.consents.codes.text} checked={agreed} onChange={setAgreed} disabled={waiting} /> : null}
      {onEnter || (site.canAskOffice && onAskOffice) ? (
        <div className="flex flex-wrap gap-x-5">
          {site.canAskOffice && onAskOffice ? <button type="button" className={LINK_BUTTON} disabled={waiting} onClick={onAskOffice}>{t('agents.portals.connect.missing')}</button> : null}
          {onEnter ? <button type="button" className={LINK_BUTTON} disabled={waiting} onClick={onEnter}>{t('agents.portals.connect.enterMyself')}</button> : null}
        </div>
      ) : null}
      <StageFooter>
        <Button type="button" variant="outline" disabled={waiting} onClick={onLater}>{t('agents.cancel')}</Button>
        <Button type="submit" form={id} disabled={!ready || busy} loading={send.busy} data-testid="agent-portal-connect">{t('agents.portals.connect.action')}</Button>
      </StageFooter>
    </form>
  );
}
