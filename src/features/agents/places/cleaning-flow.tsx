import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENTS_PATH, agentFlowPath } from '../agents-paths';
import { LINK_BUTTON } from '../components/agent-looks';
import { useAgentsOn } from '../use-agents-on';
import { useCleaningFlow } from './flow-of-routine';

/** Who asked for a cleaning: the name of the flow. Until it is known, and with the agents off, the words of before. */
export function CleaningOrigin({ children }: { children: ReactNode }) {
  return useAgentsOn().on ? <NameOfCleaningFlow>{children}</NameOfCleaningFlow> : children;
}

function NameOfCleaningFlow({ children }: { children: ReactNode }) {
  return useCleaningFlow()?.name ?? children;
}

/** In the cleaning card of a home: what the flow does there, and the way to it. */
export function CleaningFlowNote({ children }: { children: ReactNode }) {
  return useAgentsOn().on ? <CleaningFlow /> : children;
}

function CleaningFlow() {
  const { t } = useTranslation();
  const flow = useCleaningFlow();
  if (!flow) return <Link to={AGENTS_PATH} className={LINK_BUTTON}>{t('agents.places.openAgents')}</Link>;
  const working = flow.status === 'active';
  return (
    <div className="w-full space-y-1" data-testid="cleaning-flow">
      <p className="flex items-start gap-2 rounded-lg bg-(--ametista-50) px-3.5 py-2.5 text-sm wrap-anywhere">
        <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--ametista-700)" />
        {t(working ? 'agents.places.cleaningOn' : 'agents.places.cleaningOff', { name: flow.name })}
      </p>
      <Link to={agentFlowPath(AGENTS_PATH, flow.id)} className={LINK_BUTTON}>{t('agents.places.openFlow')}</Link>
    </div>
  );
}
