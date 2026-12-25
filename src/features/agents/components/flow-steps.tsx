import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AgentFlowDetail, AgentFlowStep } from '@/types/agents.types';
import { AgentCard, KindChip, Row, RowList } from './agent-parts';

interface FlowStepsProps {
  flow: AgentFlowDetail;
  phone: boolean;
  /** The routines that can be opened from here, by id: the name of a step made of one of them opens it. */
  routineIds?: readonly string[];
  onOpenRoutine?: (routineId: string) => void;
  onAddStep?: () => void;
}

function StepName({ step, onOpen }: { step: AgentFlowStep; onOpen?: () => void }) {
  if (!onOpen) return <>{step.title}</>;
  return (
    <button type="button" onClick={onOpen} className="rounded-sm text-start font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
      {step.title}
    </button>
  );
}

export function FlowSteps({ flow, phone, routineIds = [], onOpenRoutine, onAddStep }: FlowStepsProps) {
  const { t } = useTranslation();
  const openFor = (step: AgentFlowStep) => {
    const routineId = flow.definition.steps.find((candidate) => candidate.key === step.key)?.routine;
    return onOpenRoutine && routineId && routineIds.includes(routineId) ? () => onOpenRoutine(routineId) : undefined;
  };
  const add = onAddStep ? <Button type="button" variant="outline" className="min-h-11 text-[13px]" onClick={onAddStep}><Plus aria-hidden="true" className="size-4" />{t('agents.flow.addStep')}</Button> : undefined;

  return (
    <AgentCard title={t('agents.flow.howItWorks')} action={add} testId="agent-steps">
      {phone ? (
        <RowList>
          {flow.steps.map((step) => <Row key={step.key} title={<StepName step={step} onOpen={openFor(step)} />} detail={step.detail} end={<KindChip kind={step.kind} />} />)}
        </RowList>
      ) : (
        <ol role="list" className={cn('grid gap-7', flow.steps.length === 3 ? 'grid-cols-3' : flow.steps.length === 2 ? 'grid-cols-2' : flow.steps.length === 1 ? 'grid-cols-1' : 'grid-cols-2 xl:grid-cols-4')}>
          {flow.steps.map((step, index) => (
            <li
              key={step.key}
              className={cn(
                'relative min-w-0 rounded-lg border bg-card p-3.5',
                step.kind === 'routine' ? 'border-[#a9c6c8]' : 'border-[#d8ccf2]',
                index < flow.steps.length - 1 && 'after:absolute after:-right-[29px] after:top-1/2 after:h-0.5 after:w-7 after:bg-[#c9b9ec] after:content-[""]',
                flow.steps.length > 3 && index % 4 === 3 && 'after:hidden',
                flow.steps.length > 3 && index % 2 === 1 && 'max-xl:after:hidden',
              )}
            >
              <KindChip kind={step.kind} />
              <p className="mt-2 text-[15px] font-semibold leading-snug wrap-anywhere"><StepName step={step} onOpen={openFor(step)} /></p>
              {step.detail ? <p className="mt-0.5 text-[13px] leading-normal text-(--stone-700) wrap-anywhere">{step.detail}</p> : null}
              {step.status !== 'idle' ? <p className="mt-1 text-[13px] font-semibold text-info-foreground">{t(`agents.stepStatus.${step.status}`)}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </AgentCard>
  );
}
