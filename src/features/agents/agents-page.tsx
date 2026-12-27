import { Suspense, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { useRoutineDesk } from '@/components/routines/use-routine-desk';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { TabCount } from '@/components/ui/tab-count';
import { tabLinkClass } from '@/components/ui/tab-styles';
import { useAutomationStore } from '@/features/automation/automation-store';
import { HostAutomationList } from '@/features/automation/host-automation-list';
import { useAutomationOffers } from '@/features/automation/use-automation-offers';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useAgentFlows, useAgentOverview, useAgentRuns, useAgentSettings } from '@/queries/agents.queries';
import type { AgentFlowSummary } from '@/types/agents.types';
import { isAsking, isOpenRun, isOutOfCredit, isRoutineOnly, mayAnswer, monthName, type AskingRun } from './agents-model';
import { AGENT_TABS, agentTabPath, type AgentTab } from './agents-paths';
import { useAgentScreens, type AgentBuilderRequest } from './agents-screens';
import { automationKindOf } from './builtin-automation';
import { useAskedChange } from './builder/use-asked-change';
import { AgentAutomations } from './components/agent-automations';
import { BuiltinPanel } from './components/builtin-panel';
import { FlowsTab } from './components/flows-tab';
import { ListLoading } from './components/list-states';
import { PersonPanel } from './components/person-panel';
import { ReadyFlows } from './components/ready-flows';
import { QuestionCard } from './components/question-card';
import { RulesTab } from './components/rules-tab';
import { RunsTab } from './components/runs-tab';
import { CreditPanel, WelcomePanel } from './components/start-panels';
import { useAgentAccess, useAgentsBase } from './use-agents-base';
import { useWelcome } from './use-welcome';
import { LINK_BUTTON } from './components/agent-looks';

const isTab = (value: string | null): value is AgentTab => AGENT_TABS.some((tab) => tab === value);

export function AgentsPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const phone = useMediaQuery(PHONE_QUERY);
  const base = useAgentsBase();
  const { flags } = useFeatureFlags();
  const { canWrite } = useAgentAccess();
  const screens = useAgentScreens();
  const overview = useAgentOverview();
  const flows = useAgentFlows();
  const settings = useAgentSettings();
  const outOfCredit = isOutOfCredit(settings.data?.credit);
  const runs = useAgentRuns({}, outOfCredit);
  const offers = useAutomationOffers();
  const openAutomation = useAutomationStore((state) => state.open);
  const welcome = useWelcome();
  const tabsRef = useRef<HTMLElement>(null);
  const [builtin, setBuiltin] = useState<AgentFlowSummary | null>(null);
  const [asking, setAsking] = useState<AskingRun | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const [building, setBuilding] = useState<AgentBuilderRequest | null>(null);
  const [adding, setAdding] = useState(false);
  const { builder: Builder, memory: Memory, suggestions: Suggestions } = screens;
  const write = () => setBuilding({ intent: 'new' });
  const canPrepare = canWrite && Builder !== undefined;
  const desk = useRoutineDesk({
    libraryReady: flows.isSuccess && (flags.routines || canPrepare),
    createFromLibrary: true,
    withRoutines: flags.routines,
    // An address that names a model of the routines asks for that one, not for a choice.
    lead: canPrepare && !(flags.routines && params.has('preset')) ? {
      title: t('agents.models'),
      description: t('agents.templates.description'),
      content: (close) => {
        const goToBuilder = () => {
          close();
          write();
        };
        return <ReadyFlows aboveRoutines={flags.routines} onReady={goToBuilder} onWrite={goToBuilder} />;
      },
    } : undefined,
  });

  const tabs = AGENT_TABS.filter((tab) => (tab === 'memory' ? screens.memory : tab === 'suggestions' ? screens.suggestions : true));
  const wanted = params.get('tab');
  const current = isTab(wanted) && tabs.includes(wanted) ? wanted : 'flows';
  const counts: Partial<Record<AgentTab, number>> = { memory: overview.data?.counts.memoryToConfirm, suggestions: overview.data?.counts.suggestions };
  const questions = (overview.data?.questions ?? []).filter(isAsking);
  const routines = (flows.data ?? []).filter(isRoutineOnly);
  // The library of the models is a tab of routines: opened by its address, it comes before any notice.
  const showWelcome = welcome.pending && routines.length > 0 && !params.has('view');
  const builtinKinds = (flows.data ?? []).flatMap((flow) => automationKindOf(flow.builtin) ?? []);
  useAskedChange(canPrepare);

  const models = canWrite && (flags.routines || canPrepare) && flows.isSuccess
    ? <Button key="models" type="button" variant="outline" className="min-h-11" onClick={desk.openLibrary} data-testid="agent-models">{t('agents.models')}</Button>
    : null;
  const handOver = canPrepare
    ? <Button key="new" type="button" className="min-h-11" onClick={write} data-testid="agent-new"><Plus aria-hidden="true" className="size-[18px]" />{t('agents.handOver')}</Button>
    : null;

  const add = canWrite && Memory
    ? <Button key="add" type="button" className="min-h-11" onClick={() => setAdding(true)} data-testid="agent-memory-add"><Plus aria-hidden="true" className="size-[18px]" />{t('agents.memory.add')}</Button>
    : null;
  const actions = current === 'memory' ? (add ? [add] : []) : [models, handOver].filter((action) => action !== null);

  const editBuiltin = (flow: AgentFlowSummary) => {
    const kind = automationKindOf(flow.builtin);
    if (!kind || !offers[kind]) return undefined;
    return () => {
      setBuiltin(null);
      openAutomation({ kind });
    };
  };

  return (
    <div className="space-y-6 max-md:space-y-3.5" data-testid="agents-page">
      <PageHeader title={t('nav.agents')} crumbs="auto" sectionTabs={false} mobilePrimary="none" action={!phone && actions.length > 0 ? <div className="flex flex-wrap gap-4">{actions}</div> : undefined} />

      {outOfCredit ? (
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning-foreground" data-testid="agent-credit-notice">
          <p className="min-w-0 flex-[1_1_14rem] font-semibold">{t('agents.credit.finished', { month: monthName(i18n.language) })}</p>
          <button type="button" className={LINK_BUTTON} aria-haspopup="dialog" onClick={() => setCreditOpen(true)}>{t('agents.credit.what')}</button>
        </div>
      ) : null}

      {current === 'flows' && overview.isError ? <ErrorState title={t('agents.question.loadError')} error={overview.error} onRetry={() => void overview.refetch()} testId="agent-questions-error" /> : null}
      {current === 'flows' && questions.length > 0 ? (
        <section aria-labelledby="agent-questions" className="space-y-3" data-testid="agent-questions">
          <h2 id="agent-questions" className="font-sans text-lg font-semibold tracking-normal max-md:sr-only">{t('agents.question.title')}</h2>
          {questions.map((run) => (
            <QuestionCard key={run.question.id} run={run} place="list" canAnswer={mayAnswer(run.question, canWrite)} onOpenPerson={setAsking} onAnswered={() => tabsRef.current?.focus()} />
          ))}
        </section>
      ) : null}

      <nav ref={tabsRef} tabIndex={-1} aria-label={t('agents.tabs.label')} className="overflow-x-auto border-b outline-none [scrollbar-width:none] max-md:-mx-[var(--workspace-gutter)] max-md:px-1" data-testid="agent-tabs">
        <ul role="list" className="flex min-w-max gap-1 max-md:gap-0">
          {tabs.map((tab) => (
            <li key={tab}>
              <Link
                to={agentTabPath(base, tab)}
                aria-current={tab === current ? 'page' : undefined}
                ref={tab === current ? (link) => link?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }) : undefined}
                className={`${tabLinkClass(tab === current)} max-md:px-2`}
              >
                {t(`agents.tabs.${tab}`)}
                <TabCount count={counts[tab]} tone="warning" label={t('agents.tabs.waiting', { count: counts[tab] ?? 0 })} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {phone && current === 'flows' && (models || handOver) ? <div className="flex flex-col gap-2 *:w-full">{handOver}{models}</div> : null}
      {phone && current === 'memory' && add ? <div className="flex flex-col *:w-full">{add}</div> : null}

      {current === 'flows' ? (
        <>
          <FlowsTab
            flows={flows.data}
            error={flows.isError ? flows.error : null}
            onRetry={() => void flows.refetch()}
            phone={phone}
            onOpenBuiltin={setBuiltin}
            emptyAction={!canWrite ? undefined : canPrepare ? { label: t('agents.handOver'), onClick: write } : flags.routines ? { label: t('agents.models'), onClick: desk.openLibrary } : undefined}
          />
          {flags.dashboardTodayCards && flows.isSuccess ? <HostAutomationList except={builtinKinds} /> : null}
        </>
      ) : current === 'runs' ? <RunsTab phone={phone} /> : current === 'rules' ? <RulesTab /> : (
        <Suspense fallback={<ListLoading testId="agent-tab-loading" />}>
          {current === 'memory' && Memory ? <Memory adding={adding} onAddingChange={setAdding} /> : null}
          {current === 'suggestions' && Suggestions ? <Suggestions /> : null}
        </Suspense>
      )}

      {desk.dialogs}
      <AgentAutomations />
      {builtin ? <BuiltinPanel flow={flows.data?.find((flow) => flow.id === builtin.id) ?? builtin} onEdit={editBuiltin(builtin)} onClose={() => setBuiltin(null)} /> : null}
      {asking ? <PersonPanel run={asking} onClose={() => setAsking(null)} /> : null}
      {building && Builder ? <Suspense fallback={null}><Builder request={building} onClose={() => setBuilding(null)} /></Suspense> : null}
      {showWelcome ? <WelcomePanel flows={routines} onClose={welcome.seen} /> : null}
      {creditOpen && !showWelcome ? (
        <CreditPanel
          waiting={(runs.data ?? []).filter((run) => isOpenRun(run.status)).length}
          onClose={() => setCreditOpen(false)}
          onSeeUsage={() => {
            setCreditOpen(false);
            setParams({ tab: 'rules' });
          }}
        />
      ) : null}
    </div>
  );
}
