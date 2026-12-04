import { Sparkles, User, Users, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { TILE_PRESS_FEEDBACK } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { OwnerBulkAction } from '@/types';
import { suggestedMode, type ChoiceMode } from '../../close-journey-model';

interface ChoiceCardsProps {
  mode: ChoiceMode;
  onMode: (mode: ChoiceMode) => void;
  owners: number;
  action: OwnerBulkAction;
  onAll: () => void;
  allDisabledReason?: string;
  testId: string;
}

export function ChoiceCards({ mode, onMode, owners, action, onAll, allDisabledReason, testId }: ChoiceCardsProps) {
  const { t } = useTranslation();
  const suggested = suggestedMode(owners);
  const step = t(`ownerAccounting.bulk.step.${action}.label`);

  return (
    <div className="space-y-3" data-testid={testId}>
      <p className="text-sm font-semibold">{t('ownerAccounting.journey.choice.title')}</p>
      <div role="radiogroup" aria-label={t('ownerAccounting.journey.choice.title')} className="grid gap-3 sm:grid-cols-2">
        <ChoiceCard icon={User} mode="one" selected={mode === 'one'} suggested={suggested === 'one'} onSelect={onMode} testId={`${testId}-one`} />
        <ChoiceCard icon={Users} mode="all" selected={mode === 'all'} suggested={suggested === 'all'} onSelect={onMode} testId={`${testId}-all`} />
      </div>
      {mode === 'all' ? (
        <div className="cz-step-in flex flex-col gap-3 rounded-xl bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between" data-testid={`${testId}-all-panel`}>
          <p className="min-w-0 break-words text-sm">
            {allDisabledReason ?? t('ownerAccounting.journey.choice.allSummary', { step, count: owners })}
          </p>
          <Button type="button" onClick={onAll} disabled={allDisabledReason !== undefined || owners === 0} className="shrink-0" data-testid={`${testId}-run`}>
            <Users className="size-4" aria-hidden="true" />
            {t('ownerAccounting.journey.choice.run', { step })}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

interface ChoiceCardProps {
  icon: LucideIcon;
  mode: ChoiceMode;
  selected: boolean;
  suggested: boolean;
  onSelect: (mode: ChoiceMode) => void;
  testId: string;
}

function ChoiceCard({ icon: Icon, mode, selected, suggested, onSelect, testId }: ChoiceCardProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(mode)}
      data-testid={testId}
      className={cn(
        'flex min-h-11 min-w-0 items-start gap-3 rounded-xl border bg-card p-3 text-left transition-[border-color,box-shadow,background-color] focus-visible:outline-2 focus-visible:outline-ring',
        TILE_PRESS_FEEDBACK,
        selected ? 'border-primary ring-1 ring-primary' : 'hover:border-foreground/30',
      )}
    >
      <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-lg transition-colors', selected ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary-text')}>
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{t(`ownerAccounting.journey.choice.${mode}.title`)}</span>
          {suggested ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success-foreground">
              <Sparkles className="size-3" aria-hidden="true" />
              {t('ownerAccounting.journey.choice.suggested')}
            </span>
          ) : null}
        </span>
        <span className="block break-words text-sm text-foreground/70">{t(`ownerAccounting.journey.choice.${mode}.body`)}</span>
      </span>
    </button>
  );
}
