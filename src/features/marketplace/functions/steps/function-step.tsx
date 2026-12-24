import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { WIZARD_LINK_CLASS } from '../../components/wizard-frame';
import { MARKETPLACE_PATH } from '../../lib/marketplace-paths';
import type { LicensedContext } from '../licensed-request-model';
import { FunctionFacts } from './function-facts';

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

  return (
    <div className="flex flex-col gap-3.5" data-testid="licensed-function-step">
      <FunctionFacts entry={entry} complete />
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
