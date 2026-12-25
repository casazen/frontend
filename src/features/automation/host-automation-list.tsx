import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { useHostAutomations } from '@/queries/use-host-automations';
import { useAutomationStore } from './automation-store';
import { AUTOMATION_KINDS, HOST_KIND_OF, isHostKind, type AutomationKind } from './automation-model';
import { useAutomationOffers } from './use-automation-offers';

/** The ready-made automations next to the routines: the same panel of the Cruscotto turns each one on, changes it and turns it off. */
export function HostAutomationList({ except = [] }: { except?: readonly AutomationKind[] }) {
  const { t } = useTranslation();
  const offers = useAutomationOffers();
  const open = useAutomationStore((state) => state.open);
  const kinds = AUTOMATION_KINDS.filter(isHostKind).filter((kind) => offers[kind] && !except.includes(kind));
  const saved = useHostAutomations(kinds.length > 0).data;
  if (kinds.length === 0) return null;
  return (
    <section className="space-y-2" data-testid="host-automations">
      <h2 className="text-lg font-semibold">{t('automationMore.list.title')}</h2>
      <p className="text-sm text-muted-foreground">{t('automationMore.list.hint')}</p>
      <ul role="list" className="divide-y rounded-lg border">
        {kinds.map((kind) => {
          const title = t(`automation.kind.${kind}.short`);
          const automation = saved?.find((item) => item.kind === HOST_KIND_OF[kind]);
          const state = !automation?.enabled ? 'off' : automation.mode === 'Trial' ? 'trial' : 'on';
          return (
            <li key={kind}>
              <button type="button" aria-haspopup="dialog" onClick={() => open({ kind })} data-testid={`host-automation-${kind}`}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{title}</span>
                <span className={state === 'on' ? 'shrink-0 text-sm font-semibold text-success-foreground' : 'shrink-0 text-sm text-muted-foreground'}>{t(`automationMore.list.${state}`)}</span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
