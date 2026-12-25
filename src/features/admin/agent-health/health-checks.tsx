import { Check, CircleHelp, Clock, CodeXml, Globe, Link2, Power, ShieldCheck, Sparkles, Square, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PanelSection } from '@/components/shared/panel-section';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import type { AgentHealth, AgentServiceKey, AgentServiceStatus } from '@/types/agent-health.types';
import { FLUSH, TileRow } from './health-parts';
import { useHealthWords } from './use-health-words';

const SERVICE_ICONS: Record<AgentServiceKey, LucideIcon> = { aiProvider: Sparkles, scripts: CodeXml, webhooks: Link2, portals: Globe };

const SERVICE_STATUS: Record<AgentServiceStatus, { tone: StatusTone; icon: LucideIcon }> = {
  ok: { tone: 'success', icon: Check },
  degraded: { tone: 'warning', icon: Clock },
  down: { tone: 'danger', icon: TriangleAlert },
  off: { tone: 'neutral', icon: Power },
};

export function ServicesCard({ services }: { services: AgentHealth['services'] }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  return (
    <PanelSection level={2} title={t('agents.health.services.title')} className={FLUSH} testId="agent-health-services">
      <ul role="list" className="divide-y">
        {services.map(({ key, status, reasonCode, checkedAt }) => {
          const { tone, icon } = SERVICE_STATUS[status];
          const detail = [
            reasonCode ? words.service(reasonCode) : null,
            checkedAt ? t('agents.health.services.checkedAt', { time: words.time(checkedAt) }) : null,
          ].filter(Boolean).join(' ');
          return <TileRow key={key} icon={SERVICE_ICONS[key]} title={t(`agents.health.services.${key}`)} detail={detail} end={<StatusPill tone={tone} icon={icon} className="shrink-0">{t(`agents.health.services.status.${status}`)}</StatusPill>} />;
        })}
      </ul>
    </PanelSection>
  );
}

const GUARDRAILS: { key: keyof AgentHealth['guardrails']; icon: LucideIcon }[] = [
  { key: 'outOfLimits', icon: ShieldCheck },
  { key: 'blocked', icon: Square },
  { key: 'invalidAnswers', icon: X },
  { key: 'unknownTools', icon: CircleHelp },
];

export function GuardrailsCard({ guardrails, id }: { guardrails: AgentHealth['guardrails']; id: string }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  return (
    <PanelSection level={2} id={id} title={t('agents.health.guardrails.title')} className={FLUSH} testId="agent-health-guardrails">
      <ul role="list" className="divide-y">
        {GUARDRAILS.map(({ key, icon }) => {
          const broken = key === 'outOfLimits' && guardrails[key] > 0;
          return (
            <TileRow key={key} icon={icon} tone={broken ? 'danger' : 'plain'} title={t(`agents.health.guardrails.${key}`)} detail={t(`agents.health.guardrails.${key}Hint`)}
              end={<span className={cn('text-lg font-bold tabular-nums', broken ? 'text-danger-foreground' : 'text-(--ink-900)')}>{words.number(guardrails[key])}</span>} />
          );
        })}
      </ul>
    </PanelSection>
  );
}
