import { ArrowUp, Clock, ShieldAlert, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { NoticeBar } from '@/components/shared/notice-bar';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import type { AgentAlertKind, AgentHealthAlert } from '@/types/agent-health.types';
import { useStaffAccess } from '../use-staff-access';
import { FLUSH, Tile } from './health-parts';
import { useHealthWords, type HealthWords } from './use-health-words';

const AI_SETTINGS_PATH = '/app/admin/ai';

const LOOKS: Record<AgentAlertKind, { icon: LucideIcon; tone: 'danger' | 'warning' }> = {
  failures: { icon: TriangleAlert, tone: 'danger' },
  stuck: { icon: Clock, tone: 'warning' },
  providerDown: { icon: Sparkles, tone: 'danger' },
  tokens: { icon: ArrowUp, tone: 'warning' },
  outOfLimits: { icon: ShieldAlert, tone: 'danger' },
};

export function OpenAlerts({ alerts, onSee }: { alerts: readonly AgentHealthAlert[]; onSee: (kind: AgentAlertKind) => void }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const allowed = useStaffAccess();
  if (alerts.length === 0) {
    return <NoticeBar tone="success"><strong className="font-semibold">{t('agents.health.alerts.none')}</strong> {t('agents.health.alerts.noneText')}</NoticeBar>;
  }
  return (
    <PanelSection
      level={2}
      title={t('agents.health.alerts.title')}
      className={FLUSH}
      testId="agent-health-alerts"
      action={<span className="grid min-w-5 place-items-center rounded-full bg-(--terra-600) px-1.5 text-xs font-semibold leading-5 text-white tabular-nums"><span aria-hidden="true">{alerts.length}</span><span className="sr-only">{t('agents.health.alerts.count', { count: alerts.length })}</span></span>}
    >
      <ul role="list" className="divide-y">
        {alerts.map((alert) => {
          const { icon, tone } = LOOKS[alert.kind];
          const see = t(`agents.health.alerts.see.${alert.kind}`);
          return (
            <li key={alert.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 px-5 py-3.5 max-md:px-3.5" data-kind={alert.kind}>
              <Tile icon={icon} tone={tone} />
              <div className="min-w-0 flex-1 basis-52">
                <p className="text-sm font-semibold">{t(`agents.health.alerts.kind.${alert.kind}`)}</p>
                <p className="text-[13px] leading-snug text-(--stone-700)">{alertFacts(alert, words, t)}</p>
              </div>
              {alert.kind !== 'providerDown' ? (
                <Button type="button" variant="outline" size="sm" className="max-md:min-h-11 max-md:w-full" onClick={() => onSee(alert.kind)}>{see}</Button>
              ) : allowed(AI_SETTINGS_PATH) ? (
                <Button asChild variant="outline" size="sm" className="max-md:min-h-11 max-md:w-full"><Link to={AI_SETTINGS_PATH}>{see}</Link></Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </PanelSection>
  );
}

function alertFacts({ count, openedAt, lastAt }: AgentHealthAlert, words: HealthWords, t: ReturnType<typeof useTranslation>['t']): string {
  const cases = t('agents.health.alerts.cases', { count });
  if (count === 1 || openedAt === lastAt) return `${cases} · ${words.moment(lastAt)}`;
  return `${cases} · ${words.moment(openedAt, 'first')} · ${words.moment(lastAt, 'last')}`;
}
