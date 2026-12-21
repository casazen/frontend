import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ListChecks } from 'lucide-react';
import { WizardDone } from '@/components/shared/wizard/wizard-done';
import { Alert } from '@/components/ui/alert';
import type { MarketplaceFunctionBulkRequest, MarketplacePropertyRef } from '@/types';
import { WIZARD_LINK_CLASS } from '../../components/wizard-frame';
import { MARKETPLACE_MINE_PATH } from '../../lib/marketplace-paths';
import { usePropertyConnectionJourney } from '../../lib/use-property-connection-journey';
import { requestOutcome, type LicensedContext, type RequestOutcome } from '../licensed-request-model';

const TITLE_TEXT: Readonly<Record<RequestOutcome, string>> = {
  requested: 'marketplace.licensed.requested.title.requested',
  alreadyActive: 'marketplace.licensed.requested.title.alreadyActive',
  nothingToAsk: 'marketplace.licensed.requested.title.nothingToAsk',
};

interface RequestedStepProps {
  context: LicensedContext;
  result: MarketplaceFunctionBulkRequest | undefined;
  exitPath: string;
}

function PropertyList({ title, properties, testId }: { title: string; properties: readonly MarketplacePropertyRef[]; testId: string }) {
  if (properties.length === 0) return null;
  return (
    <section className="min-w-0 space-y-1" data-testid={testId}>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="list-disc space-y-0.5 pl-5 text-sm">
        {properties.map((property) => (
          <li key={property.id} className="break-words">
            {property.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RequestedStep({ context, result, exitPath }: RequestedStepProps) {
  const { t } = useTranslation();
  const journey = usePropertyConnectionJourney();
  const outcome = requestOutcome(result);
  const name = result?.name ?? context.entry?.name ?? t('marketplace.licensed.thisFunction');
  const firstNotLinked = result?.notLinked[0];

  return (
    <div data-testid="licensed-requested">
      <WizardDone
        title={t(TITLE_TEXT[outcome])}
        description={name}
        lead={outcome === 'requested' ? t('marketplace.licensed.requested.lead') : undefined}
        whatNext={[{ text: t('marketplace.licensed.requested.whatNext.daily'), icon: CalendarClock }, { text: t('marketplace.licensed.requested.whatNext.seeActive'), icon: ListChecks }]}
        primary={{ label: t('marketplace.licensed.requested.done'), to: exitPath }}
        secondary={{ label: t('marketplace.licensed.requested.later'), to: exitPath }}
      >
        <div className="min-w-0 space-y-4 rounded-lg border p-4" data-testid="licensed-requested-status" data-outcome={outcome}>
          <PropertyList title={t('marketplace.licensed.requested.groups.requested')} properties={result?.requested ?? []} testId="licensed-group-requested" />
          <PropertyList title={t('marketplace.licensed.requested.groups.alreadyActive')} properties={result?.alreadyActive ?? []} testId="licensed-group-active" />
          {result && result.notDone.length > 0 ? (
            <>
              <PropertyList title={t('marketplace.licensed.requested.groups.notDone')} properties={result.notDone} testId="licensed-group-not-done" />
              <Alert variant="warning" data-testid="licensed-not-done-note">
                {t('marketplace.licensed.requested.notDone')}
              </Alert>
            </>
          ) : null}
          {result && result.notLinked.length > 0 ? (
            <>
              <PropertyList title={t('marketplace.licensed.requested.groups.notLinked')} properties={result.notLinked} testId="licensed-group-not-linked" />
              <Alert variant="warning" data-testid="licensed-not-linked-note">
                <p>{t('marketplace.licensed.requested.notLinked')}</p>
                {firstNotLinked ? (
                  <Link to={journey(firstNotLinked.id)} className={WIZARD_LINK_CLASS} data-testid="licensed-channels-link">
                    {t('activationJourney.openPreparation')}
                  </Link>
                ) : null}
              </Alert>
            </>
          ) : null}
          {outcome === 'nothingToAsk' && result?.notLinked.length === 0 && result.notDone.length === 0 ? (
            <p className="text-sm" data-testid="licensed-nothing-to-ask">
              {t('marketplace.licensed.requested.nothingToAsk')}
            </p>
          ) : null}
          <p className="text-sm" data-testid="licensed-next-step">
            {t('marketplace.licensed.requested.nextStep')}{' '}
            <Link to={MARKETPLACE_MINE_PATH} className={WIZARD_LINK_CLASS} data-testid="licensed-see-active">
              {t('marketplace.licensed.requested.seeActive')}
            </Link>
          </p>
        </div>
      </WizardDone>
    </div>
  );
}
