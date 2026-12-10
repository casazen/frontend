import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import type { MarketplaceCostInvoicer } from '@/types';
import { WIZARD_LINK_CLASS } from '../../components/wizard-frame';
import { MARKETPLACE_PATH } from '../../lib/marketplace-paths';
import { costTextOf, type LicensedContext } from '../licensed-request-model';

const INVOICER_TEXT: Readonly<Record<MarketplaceCostInvoicer, string>> = {
  Unknown: 'marketplace.card.invoicedBy.Unknown',
  Partner: 'marketplace.card.invoicedBy.Partner',
  CasaZen: 'marketplace.card.invoicedBy.CasaZen',
  ChannelManager: 'marketplace.card.invoicedBy.ChannelManager',
};

interface FunctionStepProps {
  context: LicensedContext;
}

export function FunctionStep({ context }: FunctionStepProps) {
  const { t } = useTranslation();
  const { entry } = context;

  if (context.entryStatus === 'pending') {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-muted p-4 text-sm" role="status" data-testid="licensed-function-loading">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('marketplace.licensed.function.loading')}
      </div>
    );
  }
  if (context.entryStatus === 'error' || !entry) {
    return (
      <Alert variant="warning" title={t('marketplace.detail.notFound')} data-testid="licensed-function-unavailable">
        <p>{t('marketplace.detail.notFoundDescription')}</p>
        <Link to={MARKETPLACE_PATH} className={WIZARD_LINK_CLASS}>
          {t('marketplace.licensed.backToMarketplace')}
        </Link>
      </Alert>
    );
  }

  const cost = costTextOf(entry.cost);

  return (
    <div className="flex flex-col gap-5" data-testid="licensed-function-step">
      <section className="min-w-0 space-y-1" aria-labelledby="licensed-what">
        <h3 id="licensed-what" className="text-sm font-semibold">
          {t('marketplace.licensed.function.whatItDoes')}
        </h3>
        <p className="break-words text-sm" data-testid="licensed-what-it-does">
          {entry.whatItDoes}
        </p>
      </section>
      <section className="min-w-0 space-y-1" aria-labelledby="licensed-audience">
        <h3 id="licensed-audience" className="text-sm font-semibold">
          {t('marketplace.licensed.function.audience')}
        </h3>
        <p className="break-words text-sm">{entry.audience}</p>
      </section>
      <section className="min-w-0 space-y-1" aria-labelledby="licensed-cost">
        <h3 id="licensed-cost" className="text-sm font-semibold">
          {t('marketplace.licensed.function.cost')}
        </h3>
        <p className="break-words text-sm" data-testid="licensed-cost">
          {cost ?? t('marketplace.licensed.function.costUnknown')}
          {cost ? ` (${t(INVOICER_TEXT[entry.cost.invoicedBy] ?? INVOICER_TEXT.Unknown)})` : null}
        </p>
      </section>
      <section className="min-w-0 space-y-1" aria-labelledby="licensed-scope">
        <h3 id="licensed-scope" className="text-sm font-semibold">
          {t('marketplace.licensed.function.scopeTitle')}
        </h3>
        <p className="break-words text-sm" data-testid="licensed-scope">
          {t('marketplace.licensed.function.scope')}
        </p>
      </section>
      {entry.status === 'Active' ? (
        <Alert variant="success" data-testid="licensed-already-active">
          <p>{t('marketplace.licensed.function.alreadyActive')}</p>
          <Link to={MARKETPLACE_PATH} className={WIZARD_LINK_CLASS}>
            {t('marketplace.licensed.backToMarketplace')}
          </Link>
        </Alert>
      ) : null}
    </div>
  );
}
