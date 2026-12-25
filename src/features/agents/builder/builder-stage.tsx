import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, LoaderCircle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAgentFlow, useAgentSettings } from '@/queries/agents.queries';
import type { AgentAutonomy, AgentRequestState } from '@/types/agents.types';
import { AUTONOMIES, caseOf, euros, hasAgents } from '../agents-model';
import { agentFlowPath } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { LINK_BUTTON } from '../components/agent-looks';
import { CasaZenSays, PanelAlert } from '../components/agent-panel';
import { FactList, KindChip, KindChips, Row, RowList } from '../components/agent-parts';
import { RadioCards } from '../components/radio-cards';
import { useAgentsBase } from '../use-agents-base';
import { appPath, hasStepper, isSingleRequest, lastExchange, stepOf } from './builder-model';
import { BeforeAfter, BuilderStepper, OutcomeRow, StageFooter, YouSaid } from './builder-parts';
import { QuestionStage, WrittenAnswer } from './question-stage';
import { StartStage } from './start-stage';
import type { Builder } from './use-builder';

interface StageProps {
  builder: Builder;
  state: AgentRequestState;
  onCancel: () => void;
  onClose: () => void;
  /** Where there is little room the steps are said in words, and seen one by one in the panel. */
  onExpand?: () => void;
}

/** The same conversation in the panel on the side and inside «Chiedi a CasaZen»: only the frame around it changes. */
export function BuilderStage({ builder, onClose, onExpand }: Pick<StageProps, 'builder' | 'onClose' | 'onExpand'>) {
  const { t } = useTranslation();
  const { state, stage, request } = builder;
  const place = `${stage}:${state?.question?.id ?? ''}:${state?.messages.length ?? 0}`;
  const [firstPlace] = useState(place);
  const region = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // The button that was pressed is gone with its stage: without this the keyboard would start again from the top of the page.
  useEffect(() => {
    if (place !== firstPlace) moved.current = true;
    if (moved.current) region.current?.focus();
  }, [place, firstPlace]);

  const cancel = () => void builder.cancel().then((closed) => { if (closed) onClose(); });

  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none" data-testid="agent-builder-stage" data-stage={stage}>
      {hasStepper(stage, request.intent, state) ? <BuilderStepper current={stepOf(stage)} /> : null}
      {builder.resumed && stage !== 'done' ? (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-(--stone-700)">
          {t('agents.builder.resumed')}
          <button type="button" className={LINK_BUTTON} disabled={builder.busy} onClick={builder.restart}>{t('agents.builder.restart')}</button>
        </p>
      ) : null}
      {builder.changed && stage === 'question' ? <div data-testid="agent-builder-changed"><PanelAlert tone="warning" title={t('agents.builder.questionChanged')} /></div> : null}
      {stage === 'opening' ? <Working label={t('agents.builder.opening')} />
        : state === null ? <StartStage builder={builder} onCancel={cancel} />
          : <RequestStage key={place} builder={builder} state={state} onCancel={cancel} onClose={onClose} onExpand={onExpand} />}
      {builder.busy ? <Working label={t('agents.builder.working')} /> : null}
      {builder.problem ? <PanelAlert tone="danger" title={builder.problem.title}>{builder.problem.detail}</PanelAlert> : null}
    </div>
  );
}

function RequestStage(props: StageProps) {
  const { builder, state, onCancel } = props;
  switch (builder.stage) {
    case 'steps': return <StepsStage {...props} />;
    case 'edit': return <EditStage {...props} />;
    case 'match': return <MatchStage {...props} />;
    case 'covered': return <CoveredStage {...props} />;
    case 'gap': return <GapStage {...props} />;
    case 'testing': return <TestingStage {...props} />;
    case 'test': return <TestStage {...props} />;
    case 'autonomy': return <AutonomyStage {...props} />;
    case 'done': return <DoneStage {...props} />;
    default: return <QuestionStage builder={builder} state={state} onCancel={onCancel} />;
  }
}

function Working({ label }: { label: string }) {
  return <p role="status" className="flex items-center gap-2.5 text-sm text-(--stone-700)"><LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />{label}</p>;
}

function Says({ state, or }: { state: AgentRequestState; or?: string | null }) {
  const { says } = lastExchange(state);
  const words = says.length > 0 ? says : or ? [or] : [];
  return words.map((text) => <CasaZenSays key={text}>{text}</CasaZenSays>);
}

function StepsStage({ builder, state, onCancel, onExpand }: StageProps) {
  const { t } = useTranslation();
  const { intent, flowId } = builder.request;
  const adding = intent === 'addStep' || intent === 'addAgent';
  const flow = useAgentFlow(adding ? flowId ?? '' : '').data;
  const { you, says } = lastExchange(state);
  const { proposal } = state;
  if (!proposal) return <QuestionStage builder={builder} state={state} onCancel={onCancel} />;
  if (onExpand) {
    return (
      <>
        {you ? <YouSaid>{you}</YouSaid> : null}
        <Says state={state} or={proposal.goal} />
        <StageFooter>
          <Button type="button" variant="outline" disabled={builder.busy} onClick={onExpand}>{t('agents.builder.seeFlow')}</Button>
          <Button type="button" loading={builder.busy} onClick={builder.tryIt} data-testid="agent-builder-try">{t('agents.try')}</Button>
        </StageFooter>
      </>
    );
  }
  const added = proposal.steps.filter((step) => !flow?.steps.some((there) => there.kind === step.kind && there.title === step.title));
  const steps = intent === 'addStep' && added.length > 0 ? added : proposal.steps;

  return (
    <>
      {you && intent !== 'addAgent' && isSingleRequest(state) ? <YouSaid>{you}</YouSaid> : null}
      {intent === 'addAgent' ? (
        <>
          <BeforeAfter
            before={flow ? <KindChips stepKinds={flow.stepKinds} /> : '…'}
            after={<span className="flex flex-wrap gap-1.5">{proposal.steps.map((step) => <KindChip key={`${step.kind}-${step.title}`} kind={step.kind} label={step.kind === 'agent' ? step.title : undefined} />)}</span>}
          />
          {(says.length > 0 ? says : [proposal.goal]).map((text) => <p key={text} className="text-[15px]">{text}</p>)}
        </>
      ) : (
        <>
          <Says state={state} or={proposal.goal} />
          <RowList>
            {steps.map((step, index) => <Row key={index} title={step.title} detail={step.detail} end={<KindChip kind={step.kind} />} />)}
          </RowList>
          {proposal.facts.length > 0 ? <FactList facts={proposal.facts.map(({ label, value }) => ({ term: label, value }))} /> : null}
        </>
      )}
      <StageFooter>
        {adding
          ? <Button type="button" variant="outline" disabled={builder.busy} onClick={onCancel}>{t('agents.cancel')}</Button>
          : <Button type="button" variant="outline" disabled={builder.busy} onClick={() => builder.see('edit')}>{t('agents.edit')}</Button>}
        <Button type="button" loading={builder.busy} onClick={builder.tryIt} data-testid="agent-builder-try">{t('agents.try')}</Button>
      </StageFooter>
    </>
  );
}

function EditStage({ builder }: StageProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  return (
    <>
      <WrittenAnswer label={t('agents.builder.change')} value={text} onChange={setText} disabled={builder.busy} />
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={() => builder.see('steps')}>{t('agents.builder.back')}</Button>
        <Button type="button" disabled={!text.trim()} loading={builder.busy} onClick={() => builder.answer(text.trim())} data-testid="agent-builder-continue">{t('agents.builder.send')}</Button>
      </StageFooter>
    </>
  );
}

function MatchStage({ builder, state }: StageProps) {
  const { t } = useTranslation();
  const { you } = lastExchange(state);
  if (!state.match) return null;
  return (
    <>
      {you ? <YouSaid>{you}</YouSaid> : null}
      <BeforeAfter before={state.match.before} after={state.match.after} />
      <p className="text-[15px]">{t('agents.builder.restUnchanged')}</p>
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={() => builder.decide('separate')}>{t('agents.builder.separate')}</Button>
        <Button type="button" loading={builder.busy} onClick={() => builder.decide('modify')} data-testid="agent-builder-modify">{t('agents.builder.modify')}</Button>
      </StageFooter>
    </>
  );
}

function CoveredStage({ builder, state, onClose }: StageProps) {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const open = useAgentsStore((store) => store.open);
  const flow = useAgentFlow(state.match?.flowId ?? '').data;
  const { you } = lastExchange(state);
  if (!state.match) return null;
  const subject = flow && flow.status === 'active' && flow.builtin === null ? caseOf(flow.definition) : null;
  const leave = () => {
    builder.leave();
    onClose();
  };
  return (
    <>
      {you ? <YouSaid>{you}</YouSaid> : null}
      <Says state={state} or={state.match.before || t('agents.builder.covered')} />
      <StageFooter>
        {flow && subject ? <Button type="button" variant="outline" onClick={() => { leave(); open({ kind: 'run', flow, subject }); }}>{t('agents.runNow.start')}</Button> : <Button type="button" variant="outline" onClick={leave}>{t('agents.close')}</Button>}
        <Button asChild><Link to={agentFlowPath(base, state.match.flowId)} onClick={leave}>{t('agents.builder.open')}</Link></Button>
      </StageFooter>
    </>
  );
}

function GapStage({ builder, state, onCancel }: StageProps) {
  const { t } = useTranslation();
  const { you } = lastExchange(state);
  const alternative = state.gap?.alternative;
  return (
    <>
      {you ? <YouSaid>{you}</YouSaid> : null}
      {state.gap ? <PanelAlert tone="warning" title={state.gap.title}>{state.gap.detail}</PanelAlert> : null}
      <Says state={state} />
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={onCancel}>{t('agents.cancel')}</Button>
        {alternative
          ? <Button type="button" className="h-auto whitespace-normal" loading={builder.busy} onClick={() => builder.answer(alternative)} data-testid="agent-builder-continue">{alternative}</Button>
          : <Button type="button" loading={builder.busy} onClick={builder.restart}>{t('agents.builder.askOther')}</Button>}
      </StageFooter>
    </>
  );
}

function TestingStage({ builder }: StageProps) {
  const { t } = useTranslation();
  return (
    <>
      <Working label={t('agents.builder.testing')} />
      <p className="text-sm">{t('agents.test.sendsNothing')}</p>
      <StageFooter><Button type="button" variant="outline" onClick={() => builder.see('steps')}>{t('agents.builder.back')}</Button></StageFooter>
    </>
  );
}

const OUTCOMES = {
  ok: { icon: <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />, tone: 'bg-success-soft text-success-foreground' },
  ask: { icon: <Clock aria-hidden="true" className="size-3.5" />, tone: 'bg-[#fdf0d8] text-[#8a4b05]' },
  fail: { icon: <X aria-hidden="true" className="size-3.5" />, tone: 'bg-danger-soft text-danger-foreground' },
} as const;

function TestStage({ builder, state }: StageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { test, proposal } = state;
  if (!test) return null;
  const total = test.cases.length;
  // A change keeps the freedom the flow already has; a routine that gets its first agent has none to keep.
  const lastStep = builder.choice === 'modify' && builder.request.intent !== 'addAgent';
  const firstOf = (outcome: keyof typeof OUTCOMES) => {
    const found = test.cases.filter((testCase) => testCase.outcome === outcome);
    return found.length === 1 ? found[0].detail : null;
  };
  return (
    <>
      {total === 0 ? <p className="text-[15px]">{t('agents.test.noCases')}</p> : (
        <ul role="list">
          {(['ok', 'ask', 'fail'] as const).filter((outcome) => test.summary[outcome] > 0).map((outcome) => (
            <OutcomeRow key={outcome} {...OUTCOMES[outcome]} state={t(`agents.test.outcome.${outcome}`)}
              title={t(`agents.builder.result.${outcome}`, { count: test.summary[outcome] })}
              detail={firstOf(outcome) ?? t('agents.builder.outOf', { count: total })} />
          ))}
        </ul>
      )}
      {total > 0 ? (
        <button type="button" className={LINK_BUTTON} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="agent-builder-cases">
          {t(open ? 'agents.builder.hideCases' : 'agents.builder.seeCases', { count: total })}
        </button>
      ) : null}
      {open ? (
        <ul role="list">
          {test.cases.map((testCase, index) => <OutcomeRow key={index} {...OUTCOMES[testCase.outcome]} state={t(`agents.test.outcome.${testCase.outcome}`)} title={testCase.label} detail={testCase.detail} />)}
        </ul>
      ) : null}
      <p className="text-sm text-(--stone-700)">{t('agents.test.sendsNothing')}</p>
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy || !proposal} onClick={() => builder.see('steps')}>{t('agents.builder.back')}</Button>
        <Button type="button" loading={builder.busy} onClick={() => (lastStep ? builder.activate() : builder.see('autonomy'))} data-testid="agent-builder-continue">{t(lastStep ? 'agents.activate' : 'agents.builder.continue')}</Button>
      </StageFooter>
    </>
  );
}

function AutonomyStage({ builder, state }: StageProps) {
  const { t, i18n } = useTranslation();
  const settings = useAgentSettings().data;
  const [chosen, setChosen] = useState<AgentAutonomy | null>(null);
  const untried = state.test?.cases.length === 0;
  const autonomy = chosen ?? (untried ? 'ask' : settings?.defaultAutonomy ?? 'ask');
  const limits = state.proposal?.definition.limits;
  const maximum = limits?.maxAmount ?? settings?.defaultMaxAmount ?? null;
  const amount = maximum === null ? null : euros(maximum, limits?.currency ?? 'EUR', i18n.language);
  return (
    <>
      {untried ? <p className="text-[15px]">{t('agents.builder.untried')}</p> : null}
      <RadioCards
        legend={t('agents.autonomy.question')}
        value={autonomy}
        onChange={setChosen}
        disabled={builder.busy}
        options={AUTONOMIES.map((value) => ({
          value,
          title: t(`agents.autonomy.option.${value}`),
          detail: t(value === 'withinLimits' && amount ? 'agents.autonomy.optionHint.withinLimitsAmount' : `agents.autonomy.optionHint.${value}`, { amount }),
        }))}
      />
      {state.proposal && hasAgents(state.proposal.steps.map(({ kind, title }) => ({ kind, label: title }))) ? <p className="text-sm">{t('agents.autonomy.payments')}</p> : null}
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={() => builder.see(state.test ? 'test' : 'steps')}>{t('agents.builder.back')}</Button>
        <Button type="button" loading={builder.busy} onClick={() => builder.activate(autonomy)} data-testid="agent-builder-activate">{t(autonomy === 'testOnly' ? 'agents.builder.startTest' : 'agents.activate')}</Button>
      </StageFooter>
    </>
  );
}

function DoneStage({ builder, state, onClose }: StageProps) {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const { result } = state;
  const { says } = lastExchange(state);
  const isFlow = result?.kind === 'flow' && result.flowId;
  const path = isFlow ? agentFlowPath(base, result.flowId ?? '') : result?.kind === 'navigation' ? appPath(result.url) : null;
  return (
    <div className="flex flex-col items-center gap-3 py-5 text-center">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-(--ametista-700) text-white"><Check className="size-7" /></span>
      <h3 className="font-sans text-xl font-semibold tracking-normal wrap-anywhere">{result?.label ?? t('agents.builder.finished')}</h3>
      {says.map((text) => <p key={text} className="text-[15px]">{text}</p>)}
      {isFlow && builder.choice !== 'modify' ? <p className="text-[15px]">{t('agents.builder.whereToFind')}</p> : null}
      <StageFooter>
        <Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button>
        {path ? <Button asChild><Link to={path} onClick={onClose}>{t(isFlow ? 'agents.builder.seeFlow' : 'agents.builder.open')}</Link></Button> : null}
      </StageFooter>
    </div>
  );
}
