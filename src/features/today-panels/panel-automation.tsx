import { useTranslation } from 'react-i18next';
import { RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isWithoutAi, type AutomationKind } from '@/features/automation/automation-model';
import { useAutomationStore } from '@/features/automation/automation-store';
import { isOffered, useAutomationOffers } from '@/features/automation/use-automation-offers';
import { cn } from '@/lib/utils';

/** The offer inside a panel. Never put it where a person must decide: identity, personal data, taxes, fiscal documents. */
export function PanelAutomation({ kind, propertyId }: { kind: AutomationKind; propertyId?: string | null }) {
  const { t } = useTranslation();
  const open = useAutomationStore((state) => state.open);
  const offers = useAutomationOffers();
  if (!isOffered(offers[kind])) return null;
  const withoutAi = isWithoutAi(kind);
  const Icon = withoutAi ? RefreshCw : Sparkles;
  return (
    <div data-testid="panel-automation" data-kind={kind}
      className={cn('flex flex-wrap items-center gap-3 rounded-lg border px-3.5 py-3', withoutAi ? 'border-(--ink-200) bg-(--ink-50)' : 'border-(--ametista-200) bg-(--ametista-50)')}>
      <Icon aria-hidden="true" className={cn('size-5 shrink-0', withoutAi ? 'text-(--ink-700)' : 'text-(--ametista-700)')} />
      <p className="min-w-0 flex-1 text-sm font-semibold">{t(withoutAi ? 'panels.frame.nextTimeCasaZen' : 'panels.frame.nextTimeAi')}</p>
      <Button type="button" variant="outline" className={cn('min-h-11', withoutAi ? 'text-(--ink-700)' : 'text-(--ametista-700)')} aria-haspopup="dialog" onClick={() => open({ kind, propertyId: propertyId ?? undefined })}>
        {t(withoutAi ? 'automation.giveToCasaZen' : 'automation.giveToAi')}
      </Button>
    </div>
  );
}
