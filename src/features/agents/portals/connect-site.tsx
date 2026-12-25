import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useAgentPortals, useAgentPortalSites, useConnectAssistedPortal, useOpenAgentPortalPage } from '@/queries/agents.queries';
import type { AgentPortalPage, AgentPortalSites } from '@/types/agents.types';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays } from '../components/agent-panel';
import { ListLoading } from '../components/list-states';
import { RadioCards } from '../components/radio-cards';
import { Credentials } from './credentials';
import { LetterToOffice } from './letter-to-office';
import { pageSize } from './page-size';
import { StageTitle } from './portal-frame';
import { credentialKindOf, sitesToConnect, type SiteChoice } from './portal-model';
import { usePortalHomes, usePortalWords } from './use-portal-words';

interface ConnectSiteProps {
  onConnected: (connectionId: string, page?: AgentPortalPage) => void;
  onClose: () => void;
}

/** From the homes to the site: CasaZen finds which one, and asks only for what is missing. */
export function ConnectSite({ onConnected, onClose }: ConnectSiteProps) {
  const { t } = useTranslation();
  const sites = useAgentPortalSites();
  const portals = useAgentPortals();
  const { homes, ...properties } = usePortalHomes();
  const [chosen, setChosen] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // A connection just made is in the list before the panel moves on: the site stays the one that was asked about.
  const [choice, setChoice] = useState<SiteChoice | null>(null);
  const queries = [sites, portals, properties];
  const failed = queries.find(({ isError }) => isError);
  const known = Boolean(sites.data && portals.data && !properties.isPending);
  const choices = known && sites.data?.ready ? sitesToConnect(sites.data.sites, homes, portals.data ?? []) : [];
  const found = choices.length === 1 ? choices[0] : choices.find(({ site }) => site.key === chosen);
  if (!choice && !failed && found) setChoice(found);

  if (choice && sites.data) {
    return asking ? <LetterToOffice choice={choice} onClose={onClose} />
      : <NewAccess choice={choice} sites={sites.data} onAskOffice={() => setAsking(true)} onConnected={onConnected} onClose={onClose} />;
  }
  if (failed) {
    return (
      <>
        <StageTitle>{t('agents.portals.connect.title')}</StageTitle>
        <ErrorState title={t('agents.portals.loadError')} error={failed.error} onRetry={() => queries.filter(({ isError }) => isError).forEach(({ refetch }) => void refetch())} testId="agent-portal-error" />
        <CloseFooter onClose={onClose} />
      </>
    );
  }
  if (!known) {
    return (
      <>
        <StageTitle>{t('agents.portals.connect.title')}</StageTitle>
        <ListLoading testId="agent-portal-loading" />
      </>
    );
  }

  if (choices.length === 0) return <NothingToConnect reason={!sites.data?.ready ? 'notReady' : homes.length === 0 ? 'noHomes' : 'none'} onClose={onClose} />;
  return <ChooseSite choices={choices} onChoose={setChosen} onClose={onClose} />;
}

function NothingToConnect({ reason, onClose }: { reason: 'notReady' | 'noHomes' | 'none'; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <StageTitle>{t('agents.portals.connect.title')}</StageTitle>
      <CasaZenSays>{t(`agents.portals.connect.${reason}`)}</CasaZenSays>
      <CloseFooter onClose={onClose} />
    </>
  );
}

function CloseFooter({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <StageFooter><Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button></StageFooter>;
}

function ChooseSite({ choices, onChoose, onClose }: { choices: readonly SiteChoice[]; onChoose: (key: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { where } = usePortalWords();
  const [key, setKey] = useState<string | null>(null);
  return (
    <>
      <StageTitle>{t('agents.portals.connect.which')}</StageTitle>
      <RadioCards
        legend={t('agents.portals.connect.which')}
        options={choices.map(({ site, homes }) => ({
          value: site.key,
          title: site.name,
          detail: [t('agents.portals.homes', { count: homes.length }), where(site)].filter(Boolean).join(' '),
        }))}
        value={key}
        onChange={setKey}
      />
      <StageFooter>
        <Button type="button" variant="outline" onClick={onClose}>{t('agents.cancel')}</Button>
        <Button type="button" disabled={!key} onClick={() => { if (key) onChoose(key); }}>{t('agents.builder.continue')}</Button>
      </StageFooter>
    </>
  );
}

interface NewAccessProps {
  choice: SiteChoice;
  sites: AgentPortalSites;
  onAskOffice: () => void;
  onConnected: ConnectSiteProps['onConnected'];
  onClose: () => void;
}

function NewAccess({ choice, sites, onAskOffice, onConnected, onClose }: NewAccessProps) {
  const { t } = useTranslation();
  const { where } = usePortalWords();
  const connect = useConnectAssistedPortal();
  const open = useOpenAgentPortalPage();
  const { site, homes, portal } = choice;
  async function enter() {
    const known = portal ?? await connect.mutateAsync({ portalKey: site.key, propertyIds: homes.map(({ id }) => id) });
    // The connection is there even if the page does not open: the next stage offers to try again.
    onConnected(known.id, await open.mutateAsync({ id: known.id, size: pageSize() }).catch(() => undefined));
  }
  const busy = connect.isPending || open.isPending;
  const place = where(site);
  if (credentialKindOf(site)) {
    return (
      <Credentials
        choice={choice}
        sites={sites}
        busy={busy}
        onAskOffice={portal ? undefined : onAskOffice}
        onEnter={site.access.includes('assisted') ? () => void enter().catch(() => undefined) : undefined}
        onSaved={(saved) => onConnected(saved.id)}
        onLater={onClose}
      />
    );
  }
  return (
    <>
      <StageTitle>{site.name}</StageTitle>
      <CasaZenSays>{place ? t('agents.portals.connect.enterRegion', { count: homes.length, where: place }) : t('agents.portals.connect.enterSite', { count: homes.length })}</CasaZenSays>
      <StageFooter>
        <Button type="button" variant="outline" onClick={onClose}>{t('agents.cancel')}</Button>
        <Button type="button" loading={busy} onClick={() => void enter().catch(() => undefined)}>{t(site.access.includes('spidAutomatic') ? 'agents.portals.access.enterSpid' : 'agents.portals.access.enter')}</Button>
      </StageFooter>
    </>
  );
}
