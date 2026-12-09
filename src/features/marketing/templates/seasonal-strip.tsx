import { useTranslation } from 'react-i18next';
import { CalendarHeart } from 'lucide-react';
import type { MarketingTemplate } from '@/api/marketing-templates.api';
import { Button } from '@/components/ui/button';
import { CARD_LIFT } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useMarketingTemplates } from '@/queries/marketing-templates';
import { ToneTile } from '../tone-tile';
import { THEME_LOOK, currentMonth, inSeason } from './template-model';

const SHOWN = 3;

interface SeasonalStripProps {
  onUse: (template: MarketingTemplate) => void;
  onSeeAll: () => void;
}

export function SeasonalStrip({ onUse, onSeeAll }: SeasonalStripProps) {
  const { t } = useTranslation();
  const list = useMarketingTemplates(undefined);
  const month = currentMonth();
  const seasonal = (list.data?.templates ?? []).filter((template) => template.kind === 'preset' && inSeason(template, month));
  if (seasonal.length === 0) return null;

  return (
    <section aria-labelledby="seasonal-title" className="space-y-3" data-testid="seasonal-templates">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="seasonal-title" className="flex items-center gap-2 text-lg font-semibold">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-warning-soft text-warning-foreground">
            <CalendarHeart className="size-4" />
          </span>
          {t('marketingTemplates.seasonal.title')}
        </h2>
        <Button type="button" variant="link" className="h-auto p-0" onClick={onSeeAll} data-testid="seasonal-see-all">
          {t('marketingTemplates.seasonal.seeAll')}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {seasonal.slice(0, SHOWN).map((template) => {
          const look = THEME_LOOK[template.theme] ?? THEME_LOOK.season;
          return (
            <article key={template.key} className={cn('flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4', CARD_LIFT)} data-testid={`seasonal-${template.key}`}>
              <div className="flex items-start gap-3">
                <ToneTile icon={look.icon} tone={look.tone} />
                <div className="min-w-0 space-y-1">
                  <h3 className="break-words font-semibold leading-snug">{template.name}</h3>
                  {template.description ? <p className="text-sm text-foreground/75">{template.description}</p> : null}
                </div>
              </div>
              <Button type="button" size="sm" className="mt-auto self-start" onClick={() => onUse(template)} data-testid={`seasonal-use-${template.key}`}>
                {t('marketingTemplates.seasonal.use')}
              </Button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
