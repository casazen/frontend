import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { AGENTS_PATH } from '@/features/agents/agents-paths';
import { RadioOption } from '@/features/settings/components/settings-card';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { useRevenueStrategy, useSaveRevenueStrategy } from '@/queries/use-revenue-strategy';
import { REVENUE_PRIORITIES, type RevenueStrategy } from '@/types/revenue-strategy.types';
import { numberText } from '../components/settings-draft';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';
import { RevenueStrategyHouses } from './revenue-strategy-houses';
import { GOAL_RULES, LIMIT_RULES, ceilingKey, floorKey, strategyDraft, strategyErrors, strategyUpdate, type StrategyDraft, type StrategyRule } from './revenue-strategy-model';
import { RevenueStrategyPeriods } from './revenue-strategy-periods';
import { StrategySection } from './revenue-strategy-section';

export function RevenueStrategyPage() {
  const { t } = useTranslation();
  const strategy = useRevenueStrategy();
  if (strategy.isLoading) return <Skeleton className="h-48 w-full" />;
  if (!strategy.data) {
    return <ErrorState title={t('settingsCenter.revenueStrategy.loadError')} error={strategy.error} onRetry={() => void strategy.refetch()} />;
  }
  return <StrategyEditor strategy={strategy.data} />;
}

function StrategyEditor({ strategy }: { strategy: RevenueStrategy }) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const update = useSaveRevenueStrategy();
  const saved = strategyDraft(strategy, i18n.language);
  const houseNames = Object.fromEntries(strategy.houses.flatMap(({ propertyId, name }) => [[floorKey(propertyId), name], [ceilingKey(propertyId), name]]));
  const names = Object.fromEntries(Object.keys(saved).map((key) => [key, houseNames[key] ?? t(`settingsCenter.revenueStrategy.names.${key}`)]));
  // Only what was written is kept apart: a value that changes on the server meanwhile must not look like an edit of this person.
  const [edits, setEdits] = useState<StrategyDraft>({});
  const draft = { ...saved, ...edits };
  const set = (patch: StrategyDraft) => setEdits((current) => ({ ...current, ...patch }));
  const changes = Object.keys(saved).filter((key) => draft[key] !== saved[key]).map((key) => names[key]);
  const errors = strategyErrors(draft, strategy.houses);
  const errorOf = (key: string) => {
    const error = errors[key];
    if (!error) return undefined;
    if (error.code !== 'range') return t(`settingsCenter.revenueStrategy.errors.${error.code}`);
    return t('settingsCenter.revenueStrategy.errors.range', { min: numberText(error.min, i18n.language), max: numberText(error.max, i18n.language) });
  };
  const invalid = Object.keys(errors).length > 0;
  const updateOf = (latest: RevenueStrategy) => {
    const now = strategyDraft(latest, i18n.language);
    const written = Object.fromEntries(Object.entries(edits).filter(([key, value]) => key in now && value !== saved[key]));
    return strategyUpdate({ ...now, ...written }, now, latest.houses);
  };
  const save = () => update.mutate(updateOf, {
    onSuccess: () => setEdits((current) => Object.fromEntries(Object.entries(current).filter(([key, value]) => value !== draft[key]))),
  });

  const numberField = ({ key, hint }: StrategyRule, label: string, withHint: boolean) => (
    <Field key={key} label={label} hint={hint && withHint ? t(`settingsCenter.revenueStrategy.hints.${key}`) : undefined} error={errorOf(key)}>
      <Input inputMode="numeric" value={draft[key]} onChange={(event) => set({ [key]: event.target.value })} className="max-md:h-11" data-testid={`strategy-${key}`} />
    </Field>
  );

  return (
    <div className="space-y-5" data-testid="settings-revenue-strategy">
      <Alert variant="info">
        <div className="flex items-center gap-4">
          <span className="min-w-0 flex-1">{t('settingsCenter.revenueStrategy.notice')}</span>
          {!phone && <Button asChild variant="outline" size="sm" className="shrink-0"><Link to={AGENTS_PATH}>{t('settingsCenter.pages.operations_agents.title')}</Link></Button>}
        </div>
      </Alert>
      {!strategy.updatedAt && <Alert variant="info" data-testid="strategy-first-time">{t('settingsCenter.revenueStrategy.firstTime')}</Alert>}

      <StrategySection title={t('settingsCenter.revenueStrategy.goal.title')} phone={phone}>
        <div role="radiogroup" aria-label={t('settingsCenter.revenueStrategy.goal.priority')} className="space-y-2">
          {!phone && <span aria-hidden="true" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('settingsCenter.revenueStrategy.goal.priority')}</span>}
          <div className="grid gap-2 md:grid-cols-3 md:gap-4">
            {REVENUE_PRIORITIES.map((priority) => (
              <RadioOption
                key={priority}
                name="revenue-priority"
                title={t(`settingsCenter.revenueStrategy.goal.priorities.${priority}.title`)}
                description={t(`settingsCenter.revenueStrategy.goal.priorities.${priority}.hint`)}
                checked={draft.priority === priority}
                onChange={() => set({ priority })}
              />
            ))}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {GOAL_RULES.map((rule) => numberField(rule, t(`settingsCenter.revenueStrategy.fields.${rule.key}`), true))}
        </div>
      </StrategySection>

      <StrategySection title={t('settingsCenter.revenueStrategy.limits.title')} phone={phone}>
        <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 md:gap-x-4">
          {LIMIT_RULES.map((rule) => numberField(
            rule,
            t(phone && !rule.hint ? `settingsCenter.revenueStrategy.names.${rule.key}` : `settingsCenter.revenueStrategy.fields.${rule.key}`),
            !phone,
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t(phone ? 'settingsCenter.revenueStrategy.limits.notePhone' : 'settingsCenter.revenueStrategy.limits.note')}</p>
      </StrategySection>

      <RevenueStrategyHouses houses={strategy.houses} draft={draft} onChange={set} errorOf={errorOf} phone={phone} />
      <RevenueStrategyPeriods periods={strategy.periods} houses={strategy.houses} phone={phone} />

      <SheetSaveBar
        changes={[...new Set(changes)]}
        saving={update.isPending}
        saveBlocked={invalid}
        onCancel={() => { update.reset(); setEdits({}); }}
        onSave={save}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('propertySheet.save.failed') : null}
        lastChange={strategy}
      />
    </div>
  );
}
