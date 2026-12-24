import { useTranslation } from 'react-i18next';
import type { MarketplaceCostInvoicer, MarketplaceEntryDetail } from '@/types';
import { costTextOf } from '../licensed-request-model';

const INVOICER_TEXT: Readonly<Record<MarketplaceCostInvoicer, string>> = {
  Unknown: 'marketplace.card.invoicedBy.Unknown',
  Partner: 'marketplace.card.invoicedBy.Partner',
  CasaZen: 'marketplace.card.invoicedBy.CasaZen',
  ChannelManager: 'marketplace.card.invoicedBy.ChannelManager',
};

/** On a phone the step of the request repeats only the name and the cost: the rest is in the step before. */
export function FunctionCost({ entry }: { entry: MarketplaceEntryDetail }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2 text-[13px]" data-testid="licensed-cost">
      <p className="font-semibold">{entry.name}</p>
      <p>{t('marketplace.licensed.ask.costShort', { cost: costTextOf(entry.cost) ?? t('marketplace.licensed.ask.costOnLicense') })}</p>
    </div>
  );
}

/** What the function does, what it costs and for which properties, in two columns. */
export function FunctionFacts({ entry, complete = false }: { entry: MarketplaceEntryDetail; complete?: boolean }) {
  const { t } = useTranslation();
  const cost = costTextOf(entry.cost);
  const facts = [
    { id: 'what-it-does', label: t('marketplace.licensed.function.whatItDoes'), text: entry.whatItDoes },
    ...(complete ? [{ id: 'audience', label: t('marketplace.licensed.function.audience'), text: entry.audience }] : []),
    {
      id: 'cost',
      label: t('marketplace.licensed.function.cost'),
      text: cost ? `${cost} (${t(INVOICER_TEXT[entry.cost.invoicedBy] ?? INVOICER_TEXT.Unknown)})` : t('marketplace.licensed.function.costUnknown'),
    },
    { id: 'scope', label: t('marketplace.licensed.function.scopeTitle'), text: t('marketplace.licensed.function.scope') },
  ];
  return (
    <dl className="grid gap-x-4 gap-y-2 text-[13px] md:grid-cols-[10rem_minmax(0,1fr)]">
      {facts.map(({ id, label, text }) => (
        <div key={id} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 wrap-break-word max-md:mb-1" data-testid={`licensed-${id}`}>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
