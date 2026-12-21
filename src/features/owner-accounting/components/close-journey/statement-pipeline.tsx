import { FileCheck2, FilePlus2, FileSearch, Send, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { StatementCounts } from '../../close-journey-model';

const STAGES: readonly { key: keyof Omit<StatementCounts, 'closed'>; icon: LucideIcon }[] = [
  { key: 'toPrepare', icon: FilePlus2 },
  { key: 'toVerify', icon: FileSearch },
  { key: 'approved', icon: FileCheck2 },
  { key: 'published', icon: Send },
];

export function StatementPipeline({ counts }: { counts: StatementCounts }) {
  const { t } = useTranslation();
  const firstOpen = STAGES.findIndex((stage) => stage.key !== 'published' && counts[stage.key] > 0);

  return (
    <ol role="list" aria-label={t('ownerAccounting.journey.pipeline.label')} className="grid grid-cols-2 gap-x-4 gap-y-2 border-y py-3 sm:grid-cols-4" data-testid="statement-pipeline">
      {STAGES.map((stage, index) => {
        const Icon = stage.icon;
        const count = counts[stage.key];
        const active = index === firstOpen;
        return (
          <li
            key={stage.key}
            className={cn('flex min-w-0 items-center gap-2', active && 'text-primary-text')}
            data-stage={stage.key}
            data-count={count}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xl font-semibold leading-none tabular-nums">{count}</span>
              <span className="block break-words text-xs text-foreground/70">{t(`ownerAccounting.journey.pipeline.${stage.key}`)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
