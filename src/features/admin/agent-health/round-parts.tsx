import { Check, Clock, RefreshCw, Square, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { StatusTone } from '@/lib/status-dictionary';
import type { AgentEvaluationStatus } from '@/types/agent-health.types';

const LOOKS: Record<AgentEvaluationStatus, { tone: StatusTone; icon: LucideIcon }> = {
  queued: { tone: 'info', icon: Clock },
  running: { tone: 'info', icon: RefreshCw },
  passed: { tone: 'success', icon: Check },
  failed: { tone: 'danger', icon: X },
  stopped: { tone: 'neutral', icon: Square },
};

export function RoundPill({ status }: { status: AgentEvaluationStatus }) {
  const { t } = useTranslation();
  const { tone, icon } = LOOKS[status];
  return <StatusPill tone={tone} icon={icon} className="shrink-0">{t(`agents.health.tests.status.${status}`)}</StatusPill>;
}
