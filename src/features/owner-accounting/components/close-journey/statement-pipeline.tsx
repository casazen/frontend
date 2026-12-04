import { ChevronRight, FileCheck2, FilePlus2, FileSearch, Send, type LucideIcon } from 'lucide-react';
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
    <ol role="list" aria-label={t('ownerAccounting.journey.pipeline.label')} className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="statement-pipeline">
      {STAGES.map((stage, index) => {
        const Icon = stage.icon;
        const count = counts[stage.key];
        const active = index === firstOpen;
        return (
          <li
            key={stage.key}
            className={cn('cz-enter relative flex min-w-0 items-center gap-2.5 rounded-xl border p-3', active ? 'border-primary bg-primary-soft' : 'bg-card')}
            style={{ animationDelay: `${index * 60}ms` }}
            data-stage={stage.key}
            data-count={count}
          >
            <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-lg', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground/70')}>
              <Icon className="size-4.5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-semibold leading-none tabular-nums">{count}</span>
              <span className="block break-words text-xs text-foreground/70">{t(`ownerAccounting.journey.pipeline.${stage.key}`)}</span>
            </span>
            {index < STAGES.length - 1 ? <ChevronRight aria-hidden="true" className="absolute -right-2.5 top-1/2 z-10 hidden size-4 -translate-y-1/2 rounded-full bg-background text-foreground/50 sm:block" /> : null}
          </li>
        );
      })}
    </ol>
  );
}
