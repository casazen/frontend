import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { useAgentOverview, useAgentPortal, useAgentPortalSites, useAgentRun, useOpenAgentPortalPage } from '@/queries/agents.queries';
import { useCurrentUser } from '@/queries/use-users';
import type { AgentPortalPage } from '@/types/agents.types';
import { isOpenRun, type AskingRun } from '../agents-model';
import type { AgentPortalProps } from '../agents-screens';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays } from '../components/agent-panel';
import { ListLoading } from '../components/list-states';
import { useAgentAccess } from '../use-agents-base';
import { AccessStage, Checking, CodesGuide, CodeStage, NewPassword, Problem, SpidStage } from './access-stages';
import { ConnectSite } from './connect-site';
import { Credentials } from './credentials';
import { Connected, JobAfterAccess } from './outcome-stages';
import { pageSize } from './page-size';
import { PortalFrame, StageTitle } from './portal-frame';
import { canEntrustSpid, homesCount, homesOfSite, portalInputOf, runAskingFor, stageOf } from './portal-model';
import { SiteDetails } from './site-details';
import { SitePage } from './site-page';
import { usePortalHomes } from './use-portal-words';

type Target = { id: string; page?: AgentPortalPage; isNew: boolean } | null;

/** The access to a site of somebody else: connect it, go in when only the person can, see it and stop it. One question at a time. */
export default function PortalPanel({ connectionId, details = false, onClose }: AgentPortalProps) {
  const [target, setTarget] = useState<Target>(connectionId ? { id: connectionId, isNew: false } : null);
  const page = target?.page;
  const [pageOpen, setPageOpen] = useState(false);
  const id = target?.id;
  // The browser that shows the page is one of the few there are: who leaves gives it back.
  const close = useCallback(() => {
    if (id && pageOpen) void agentsApi.portals.page.close(id).catch(() => undefined);
    onClose();
  }, [id, pageOpen, onClose]);

  return (
    <PortalFrame onClose={close}>
      {target ? (
        <Connection
          key={target.id}
          id={target.id}
          opened={page}
          isNew={target.isNew}
          details={details}
          onPageOpen={setPageOpen}
          onConnectAgain={() => setTarget(null)}
          onClose={close}
        />
      ) : <ConnectSite onConnected={(newId, opened) => setTarget({ id: newId, page: opened, isNew: true })} onClose={close} />}
    </PortalFrame>
  );
}

interface ConnectionProps {
  id: string;
  opened?: AgentPortalPage;
  isNew: boolean;
  details: boolean;
  onPageOpen: (open: boolean) => void;
  onConnectAgain: () => void;
  onClose: () => void;
}

function Connection({ id, opened, isNew, details, onPageOpen, onConnectAgain, onClose }: ConnectionProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { canWrite } = useAgentAccess();
  const { user } = useCurrentUser();
  const overview = useAgentOverview();
  const sites = useAgentPortalSites();
  const { homes } = usePortalHomes();
  const open = useOpenAgentPortalPage();
  const [page, setPage] = useState<AgentPortalPage | null>(opened ?? null);
  const [view, setView] = useState<'now' | 'details' | 'guide' | 'spid'>(details ? 'details' : 'now');
  const [acted, setActed] = useState(isNew);
  // The job that waits for this access leaves the questions as soon as it goes on: the panel still has to say how it ended.
  const [asked, setAsked] = useState<AskingRun | null>(null);
  const [settled, setSettled] = useState<string | null>(null);
  const [dueBefore, setDueBefore] = useState<string | null | undefined>(undefined);
  const found = runAskingFor(overview.data?.questions ?? [], id);
  if (found && found.question.id !== asked?.question.id) setAsked(found);
  const waiting = found && found.question.id !== settled ? found : null;
  const run = useAgentRun(asked?.id ?? '', asked !== null && waiting === null).data;
  const jobOpen = asked !== null && run !== undefined && isOpenRun(run.status);

  const [watched, setWatched] = useState(false);
  const query = useAgentPortal(id, watched || jobOpen);
  const portal = query.data;
  if (portal && dueBefore === undefined) setDueBefore(portal.nextNeededAt ?? null);
  const site = sites.data?.sites.find(({ key }) => key === portal?.portalKey);
  const stage = portal ? stageOf(portal, waiting ? portalInputOf(waiting.question)?.kind : null) : null;
  // A new code changes only its own deadline: the connection is read again while the panel waits for it.
  if (watched !== (stage === 'code')) setWatched(stage === 'code');

  const { refetch } = query;
  const jobStatus = run?.status;
  useEffect(() => {
    if (jobStatus && !isOpenRun(jobStatus)) void refetch();
  }, [jobStatus, refetch]);
  useEffect(() => onPageOpen(page !== null), [page, onPageOpen]);

  const askedId = asked?.question.id ?? null;
  const goOn = useCallback(() => {
    setActed(true);
    setSettled(askedId);
    setView('now');
  }, [askedId]);
  const entered = useCallback(() => {
    void refetch().finally(() => {
      setPage(null);
      goOn();
    });
  }, [refetch, goOn]);
  const leavePage = () => {
    setPage(null);
    void agentsApi.portals.page.close(id).catch(() => undefined);
  };
  const enter = () => open.mutate({ id, size: pageSize() }, { onSuccess: setPage });

  if (!portal) {
    return query.isError ? (
      <>
        <StageTitle>{t('agents.portals.card.title')}</StageTitle>
        {getHttpStatus(query.error) === 404
          ? <CasaZenSays>{t('agents.portals.gone')}</CasaZenSays>
          : <ErrorState title={t('agents.portals.loadError')} error={query.error} onRetry={() => void refetch()} testId="agent-portal-error" />}
        <StageFooter><Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button></StageFooter>
      </>
    ) : <><StageTitle>{t('agents.portals.card.title')}</StageTitle><ListLoading testId="agent-portal-loading" /></>;
  }
  if (page) {
    return <SitePage key={page.expiresAt} connectionId={id} name={portal.portalName} opened={page} reopening={open.isPending} onReopen={enter} onEntered={entered} onBack={leavePage} />;
  }

  const ofSomebodyElse = portal.accessKind === 'spidAutomatic' && Boolean(portal.holder) && portal.holder?.id !== user?.id;
  const onlyToSee = !canWrite || stage === 'closed' || (ofSomebodyElse && stage !== 'code');
  const atRest = stage === 'connected' && !acted && !asked;
  if (view === 'details' || onlyToSee || atRest) {
    return (
      <SiteDetails
        portal={portal}
        site={site}
        homes={homes}
        ofSomebodyElse={ofSomebodyElse}
        onResume={() => { setActed(true); setView('now'); }}
        opening={open.isPending}
        onEnter={enter}
        onConnectAgain={onConnectAgain}
        onClose={onClose}
      />
    );
  }
  if (view === 'guide') return <CodesGuide portal={portal} onDone={goOn} />;
  if (view === 'spid' && sites.data) return <SpidStage portal={portal} site={site} sites={sites.data} onSaved={goOn} onMyself={() => setView('now')} />;

  const count = homesCount(portal, homes, site);
  const access = (
    <AccessStage
      portal={portal}
      site={site}
      homes={count}
      run={waiting}
      canEntrust={canEntrustSpid(sites.data, portal.portalKey, flags.agentSpidAccess) && portal.accessKind !== 'spidAutomatic'}
      opening={open.isPending}
      onEnter={enter}
      onEntrust={() => setView('spid')}
      onClose={onClose}
    />
  );
  switch (stage) {
    case 'checking':
      return <Checking portal={portal} onClose={onClose} />;
    case 'code':
      return <CodeStage portal={portal} run={waiting} onEntered={goOn} onGuide={() => { goOn(); setView('guide'); }} onClose={onClose} />;
    case 'password':
      return <NewPassword portal={portal} run={waiting} onSaved={goOn} onClose={onClose} />;
    case 'spid':
      return sites.data && flags.agentSpidAccess ? <SpidStage portal={portal} site={site} sites={sites.data} onSaved={goOn} onMyself={() => enter()} /> : access;
    case 'credentials':
      return site && sites.data ? (
        <Credentials
          choice={{ site, homes: portal.propertyIds ? homes.filter((home) => portal.propertyIds?.includes(home.id)) : homesOfSite(site, homes), portal }}
          sites={sites.data}
          busy={open.isPending}
          onEnter={site.access.includes('assisted') ? enter : undefined}
          onSaved={goOn}
          onLater={onClose}
        />
      ) : sites.isPending ? <Checking portal={portal} onClose={onClose} /> : access;
    case 'access':
      return access;
    case 'problem':
      return <Problem portal={portal} onRetried={() => setActed(true)} onClose={onClose} />;
    default:
      return asked ? <JobAfterAccess portal={portal} run={asked} dueBefore={dueBefore ?? null} homes={count} onClose={onClose} /> : <Connected portal={portal} onClose={onClose} />;
  }
}
