import { useTranslation } from 'react-i18next';
import { RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useSender } from '@/queries/use-property-sender';
import { useWorkLog } from '@/queries/use-host-automations';
import { isWithoutAi, timesLastMonth, type AutomationKind } from './automation-model';
import { useAutomationStore, type AutomationRequest } from './automation-store';
import { isOffered, useAutomationOffers } from './use-automation-offers';

export interface AutomationOfferProps extends Pick<AutomationRequest, 'propertyId' | 'subjectId' | 'subject'> {
  kind: AutomationKind;
  className?: string;
  /** Called before the wizard opens, to close the panel the offer is in. */
  onOpen?: () => void;
}

function Offer({ kind, className, onOpen, ...request }: AutomationOfferProps) {
  const { t } = useTranslation();
  const open = useAutomationStore((state) => state.open);
  const times = timesLastMonth(kind, useWorkLog().data);
  const withoutAi = isWithoutAi(kind);
  const Icon = withoutAi ? RefreshCw : Sparkles;
  const action = t(withoutAi ? 'automation.giveToCasaZen' : 'automation.giveToAi');
  return (
    <aside data-testid="automation-offer" data-kind={kind}
      className={cn('flex flex-wrap items-center gap-3 rounded-lg border p-3', withoutAi ? 'border-(--ink-200) bg-(--ink-50)' : 'border-(--ametista-200) bg-(--ametista-50)', className)}>
      <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-md text-white', withoutAi ? 'bg-(--ink-700)' : 'bg-(--ametista-700)')}><Icon className="size-4.5" /></span>
      <p className="min-w-0 flex-1 basis-40">
        <span className="block font-semibold">{t(withoutAi ? 'automationMore.offer.casazen' : 'automationMore.offer.ai')}</span>
        {times ? <span className="block text-sm text-muted-foreground" data-testid="automation-times">{t('automationMore.times', { count: times })}</span> : null}
      </p>
      <Button type="button" variant="outline" aria-haspopup="dialog" className={cn('min-h-11 bg-card', withoutAi ? 'text-(--ink-700)' : 'border-(--ametista-300) text-(--ametista-700)')}
        aria-label={t('automation.forWork', { action, title: t(`automation.kind.${kind}.short`) })}
        onClick={() => { onOpen?.(); open({ kind, ...request }); }}>
        {action}
      </Button>
    </aside>
  );
}

function PoliceOffer(props: AutomationOfferProps & { propertyId: string }) {
  const sender = useSender(props.propertyId);
  if (!sender.data || (sender.data.sender !== 'Manual' && sender.data.state === 'Active')) return null;
  return <Offer {...props} />;
}

/** «La prossima volta…»: draws nothing when the person cannot hand this work over or it is handed over already. */
export function AutomationOffer(props: AutomationOfferProps) {
  const offers = useAutomationOffers();
  if (!isOffered(offers[props.kind])) return null;
  if (props.kind !== 'alloggiati') return <Offer {...props} />;
  return props.propertyId ? <PoliceOffer {...props} propertyId={props.propertyId} /> : null;
}
