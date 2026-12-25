import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ACTION_OUTCOME_KEYS,
  actionLabelKey,
  actionReasonKey,
  executionCodeKey,
  executionHeadline,
  parseExecutionResult,
  utcInstant,
} from '@/lib/routine-model';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useRoutineExecutions } from '@/queries/routines';
import type { RoutineExecution } from '@/types';

const EXECUTIONS_PAGE_SIZE = 50;

export function RoutineExecutionLog({ routineId }: { routineId: string | undefined }) {
  const { t, i18n } = useTranslation();
  const { data: executions, isLoading, isError } = useRoutineExecutions(routineId);

  if (isLoading) {
    return (
      <div className="space-y-2" role="status">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <span className="sr-only">{t('routines.loading')}</span>
      </div>
    );
  }
  if (isError) {
    return <p className="py-4 text-center text-sm text-destructive">{t('routines.log.loadError')}</p>;
  }
  if (!executions || executions.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">{t('routines.noExecutions')}</p>;
  }

  const when = (instant: string) =>
    formatRomeDateTime(utcInstant(instant), i18n.language, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-2">
      {executions.length >= EXECUTIONS_PAGE_SIZE && <p className="text-xs text-muted-foreground">{t('routines.log.latest', { max: EXECUTIONS_PAGE_SIZE })}</p>}
      {executions.map((execution) => (
        <ExecutionRow key={execution.id} execution={execution} when={when} />
      ))}
    </div>
  );
}

function ExecutionRow({ execution, when }: { execution: RoutineExecution; when: (instant: string) => string }) {
  const { t } = useTranslation();
  const result = parseExecutionResult(execution.resultJson);
  const headline = executionHeadline(execution.outcome, result.actions);
  const codeKey = executionCodeKey(result.code);

  return (
    <Card data-testid={`execution-${execution.id}`}>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">{when(execution.startedAt)}</p>
            {execution.completedAt && (
              <p className="text-xs text-muted-foreground">
                {t('routines.completed')}: {when(execution.completedAt)}
              </p>
            )}
            {execution.outcome === 'Waiting' && execution.resumeAt && (
              <p className="text-xs text-muted-foreground">{t('routines.log.resumesAt', { when: when(execution.resumeAt) })}</p>
            )}
          </div>
          <Badge
            variant={headline.tone === 'success' ? 'success' : headline.tone === 'danger' ? 'destructive' : 'secondary'}
            data-testid={`execution-outcome-${execution.id}`}
            data-tone={headline.tone}
          >
            {t(headline.labelKey)}
          </Badge>
        </div>

        {result.actions.length > 0 && (
          <ul className="space-y-1 text-sm" data-testid={`execution-actions-${execution.id}`}>
            {result.actions.map((action) => {
              const reasonKey = actionReasonKey(action);
              const nameKey = actionLabelKey(action.type);
              return (
                <li key={action.index} className="text-muted-foreground">
                  <span className="text-foreground">{nameKey ? t(nameKey) : t('routines.log.unknownAction')}</span>
                  {': '}
                  {t(ACTION_OUTCOME_KEYS[action.outcome])}
                  {reasonKey ? ` - ${t(reasonKey)}` : ''}
                </li>
              );
            })}
          </ul>
        )}

        {codeKey && <p className="text-sm text-muted-foreground">{t(codeKey)}</p>}
      </CardContent>
    </Card>
  );
}
