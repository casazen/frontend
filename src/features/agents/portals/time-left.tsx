import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { clockText } from './portal-model';

/** The clock runs for who sees it; who listens hears it once a minute, and at the last half minute. */
export function TimeLeft({ seconds }: { seconds: number }) {
  const { t } = useTranslation();
  const said = seconds > 30 ? t('agents.portals.time.minutes', { count: Math.ceil(seconds / 60) }) : t('agents.portals.time.last');
  return (
    <p className="flex items-center gap-1.5 text-sm text-(--stone-700)" data-testid="agent-portal-time">
      <Clock aria-hidden="true" className="size-4 shrink-0" />
      <span aria-hidden="true">{t('agents.portals.time.left', { time: clockText(seconds) })}</span>
      <span className="sr-only" aria-live="polite">{said}</span>
    </p>
  );
}
