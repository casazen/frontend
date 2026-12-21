import { User, Users, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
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
      <div role="radiogroup" aria-label={t('ownerAccounting.journey.choice.title')} className="grid gap-1 sm:grid-cols-2">
        <ChoiceCard icon={User} mode="one" selected={mode === 'one'} suggested={suggested === 'one'} onSelect={onMode} testId={`${testId}-one`} />
        <ChoiceCard icon={Users} mode="all" selected={mode === 'all'} suggested={suggested === 'all'} onSelect={onMode} testId={`${testId}-all`} />
      </div>
      {mode === 'all' ? (
        <div className="flex flex-col gap-3 border-y py-3 sm:flex-row sm:items-center sm:justify-between" data-testid={`${testId}-all-panel`}>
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
        'flex min-h-11 min-w-0 items-start gap-2 border-l-2 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring',
        selected ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted',
      )}
    >
      <Icon className="mt-1 size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{t(`ownerAccounting.journey.choice.${mode}.title`)}</span>
          {suggested ? (
            <span className="text-xs font-medium text-primary-text">
              {t('ownerAccounting.journey.choice.suggested')}
            </span>
          ) : null}
        </span>
        <span className="block break-words text-sm text-foreground/70">{t(`ownerAccounting.journey.choice.${mode}.body`)}</span>
      </span>
    </button>
  );
}
