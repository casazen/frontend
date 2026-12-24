import { useTranslation } from 'react-i18next';
import { useWorkLog } from '@/queries/use-host-automations';

/** «3 di 11 fatte oggi»: what the people of the organization closed today out of that and what is left. Without the count of the server nothing is drawn. */
export function TodayProgress({ left }: { left: number }) {
  const { t } = useTranslation();
  const today = useWorkLog().data?.today;
  if (!today || (today.people === 0 && today.casaZen === 0)) return null;
  const total = today.people + left;
  return (
    <div className="space-y-1.5" data-testid="today-progress">
      {total > 0 ? (
        <>
          <div role="progressbar" aria-label={t('automationMore.progress.label')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={today.people}
            aria-valuetext={t('automationMore.progress.done', { done: today.people, count: total })} className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-success" style={{ width: `${(today.people / total) * 100}%` }} />
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{t('automationMore.progress.done', { done: today.people, count: total })}</span>
            {today.casaZen > 0 ? <> · {t('automationMore.progress.casazen', { count: today.casaZen })}</> : null}
          </p>
        </>
      ) : <p className="text-sm text-muted-foreground">{t('automationMore.progress.casazen', { count: today.casaZen })}</p>}
    </div>
  );
}
