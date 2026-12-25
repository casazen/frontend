import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { parseActions } from '@/lib/routine-model';
import { useAgentFlow } from '@/queries/agents.queries';
import { isRoutineOnly } from '../agents-model';
import { CasaZenSays } from '../components/agent-panel';
import { RadioCards } from '../components/radio-cards';
import { StageFooter } from './builder-parts';
import { WrittenAnswer } from './question-stage';
import type { Builder } from './use-builder';

const EXAMPLES = ['cleaning', 'extraNight', 'weekendPrices'] as const;
const AGENT_JOBS = ['replies', 'reads', 'other'] as const;
type AgentJob = (typeof AGENT_JOBS)[number];

export function StartStage({ builder, onCancel }: { builder: Builder; onCancel: () => void }) {
  if (builder.stage === 'write') return <InWords builder={builder} onCancel={onCancel} />;
  if (builder.request.intent === 'new') return <NewJob builder={builder} />;
  if (builder.request.intent === 'addAgent') return <AddAgent builder={builder} flowId={builder.request.flowId ?? ''} onCancel={onCancel} />;
  return <InWords builder={builder} onCancel={onCancel} />;
}

function NewJob({ builder }: { builder: Builder }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4 py-5 text-center">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-(--ametista-700) text-white"><Sparkles className="size-6" /></span>
      <h3 className="font-sans text-xl font-semibold tracking-normal">{t('agents.builder.ask.new')}</h3>
      <div className="flex w-full flex-col gap-2">
        {EXAMPLES.map((example) => (
          <Button key={example} type="button" variant="outline" disabled={builder.busy} className="min-h-11 justify-start whitespace-normal text-start" onClick={() => builder.begin(t(`agents.builder.examples.${example}`))}>
            {t(`agents.builder.examples.${example}`)}
          </Button>
        ))}
      </div>
      <Button type="button" variant="outline" className="min-h-11" disabled={builder.busy} onClick={() => builder.see('write')} data-testid="agent-builder-write">{t('agents.builder.ownWords')}</Button>
    </div>
  );
}

function InWords({ builder, onCancel }: { builder: Builder; onCancel: () => void }) {
  const { t } = useTranslation();
  const { intent } = builder.request;
  const text = builder.draft.trim();
  return (
    <>
      {intent === 'askAuthor' ? <CasaZenSays>{t('agents.builder.askAuthorText')}</CasaZenSays> : null}
      <WrittenAnswer label={t(`agents.builder.ask.${intent}`)} value={builder.draft} onChange={builder.setDraft} disabled={builder.busy} />
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={onCancel}>{t('agents.cancel')}</Button>
        <Button type="button" disabled={!text} loading={builder.busy} onClick={() => builder.begin(text)} data-testid="agent-builder-continue">{t(intent === 'askAuthor' ? 'agents.builder.send' : 'agents.builder.continue')}</Button>
      </StageFooter>
    </>
  );
}

/** A routine that writes to the guest has two jobs an agent does well next to it; for the others the person says what is missing. */
function AddAgent({ builder, flowId, onCancel }: { builder: Builder; flowId: string; onCancel: () => void }) {
  const { t } = useTranslation();
  const flow = useAgentFlow(flowId).data;
  const [chosen, setChosen] = useState<AgentJob>('replies');
  const writesToGuest = flow !== undefined && isRoutineOnly(flow) && parseActions(flow.routine?.actionsJson).some((action) => action.type === 'MessageToGuest');
  if (!writesToGuest) return <InWords builder={builder} onCancel={onCancel} />;
  return (
    <>
      <RadioCards
        legend={t('agents.builder.ask.addAgent')}
        value={chosen}
        onChange={setChosen}
        disabled={builder.busy}
        options={AGENT_JOBS.map((job) => ({ value: job, title: t(`agents.builder.agentJobs.${job}.title`), detail: t(`agents.builder.agentJobs.${job}.detail`) }))}
      />
      <StageFooter>
        <Button type="button" variant="outline" disabled={builder.busy} onClick={onCancel}>{t('agents.cancel')}</Button>
        <Button type="button" loading={builder.busy} data-testid="agent-builder-continue"
          onClick={() => (chosen === 'other' ? builder.see('write') : builder.begin(`${t(`agents.builder.agentJobs.${chosen}.title`)}. ${t(`agents.builder.agentJobs.${chosen}.detail`)}.`))}>
          {t('agents.builder.continue')}
        </Button>
      </StageFooter>
    </>
  );
}
