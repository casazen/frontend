import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { OctorateSync } from '@/api/property-activation.api';

const ICONS = { done: CheckCircle2, pending: Clock, failed: AlertTriangle } as const;

export function OctorateSyncChecklist({ sync }: { sync: OctorateSync }) {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <div className="space-y-2">
      <h4 id={headingId} className="text-sm font-semibold">{t('activationJourney.sync.title')}</h4>
      <ul className="space-y-1" aria-labelledby={headingId}>
        {sync.steps.map((step) => {
          const Icon = ICONS[step.state];
          return (
            <li key={step.key} className="flex items-start gap-2 text-sm">
              <Icon className={step.state === 'failed' ? 'mt-0.5 size-4 shrink-0 text-destructive' : 'mt-0.5 size-4 shrink-0'} aria-hidden="true" />
              <span>{t(`activationJourney.sync.steps.${step.key}.${step.state}`)}</span>
            </li>
          );
        })}
      </ul>
      {sync.messages && <p className="text-sm text-muted-foreground">{t(`activationJourney.sync.messages.${sync.messages}`)}</p>}
      <p className="text-sm text-muted-foreground">{t(sync.ready ? 'activationJourney.sync.next.ready' : 'activationJourney.sync.next.waiting')}</p>
    </div>
  );
}
