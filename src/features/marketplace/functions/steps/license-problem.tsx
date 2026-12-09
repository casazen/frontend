import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { WIZARD_LINK_CLASS } from '../../components/wizard-frame';
import { usePropertyConnectionJourney } from '../../lib/use-property-connection-journey';
import { licensedProblemOf } from '../licensed-request-model';

interface LicenseProblemProps {
  error: unknown;
  propertyId: string;
  onRetry: () => void;
}

export function LicenseProblem({ error, propertyId, onRetry }: LicenseProblemProps) {
  const { t } = useTranslation();
  const problem = licensedProblemOf(error);
  const journey = usePropertyConnectionJourney();

  if (problem === 'notLinked' || problem === 'notConnected') {
    return (
      <Alert variant="warning" data-testid={problem === 'notLinked' ? 'licensed-not-linked' : 'licensed-not-connected'}>
        <p>{t(problem === 'notLinked' ? 'marketplace.licensed.problem.notLinked' : 'marketplace.licensed.problem.notConnected')}</p>
        <Link to={journey(propertyId)} className={WIZARD_LINK_CLASS} data-testid="licensed-channels-link">
          {t('activationJourney.openPreparation')}
        </Link>
      </Alert>
    );
  }

  return (
    <Alert
      variant="danger"
      data-testid="licensed-read-error"
      action={
        <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={onRetry}>
          {t('marketplace.licensed.problem.retry')}
        </Button>
      }
    >
      {t('marketplace.licensed.problem.generic')}
    </Alert>
  );
}
