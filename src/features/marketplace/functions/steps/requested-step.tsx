import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { MarketplaceFunctionBulkRequest, MarketplacePropertyRef } from '@/types';
import { MarketplaceList, MarketplaceRow } from '../../components/marketplace-list';
import { MarketplaceNotice } from '../../components/marketplace-notice';
import { WizardOutcome } from '../../components/wizard-frame';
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

function PropertyGroup({ title, properties, note, testId }: { title: string; properties: readonly MarketplacePropertyRef[]; note?: string; testId: string }) {
  if (properties.length === 0) return null;
  const names = properties.map((property) => property.name).join(', ');
  return <MarketplaceRow testId={testId} name={title} detail={note ? `${names} · ${note}` : names} />;
}

export function RequestedStep({ context, result, exitPath }: RequestedStepProps) {
  const { t } = useTranslation();
  const journey = usePropertyConnectionJourney();
  const outcome = requestOutcome(result);
  const name = result?.name ?? context.entry?.name ?? t('marketplace.licensed.thisFunction');
  const firstNotLinked = result?.notLinked[0];

  const groups = result ? [result.requested, result.alreadyActive, result.notDone, result.notLinked] : [];

  return (
    <div data-testid="licensed-requested">
      <WizardOutcome
        title={t(TITLE_TEXT[outcome])}
        primary={{ label: t('marketplace.licensed.requested.seeActive'), to: MARKETPLACE_MINE_PATH }}
        secondary={{ label: t('marketplace.licensed.requested.later'), to: exitPath }}
      >
        <div className="space-y-3.5 text-[13px]" data-testid="licensed-requested-status" data-outcome={outcome}>
          <p className="font-semibold">{name}</p>
          {outcome === 'requested' ? <p>{t('marketplace.licensed.requested.lead')}</p> : null}
          {groups.some((group) => group.length > 0) ? (
            <MarketplaceList>
              <PropertyGroup title={t('marketplace.licensed.requested.groups.requested')} properties={result?.requested ?? []} testId="licensed-group-requested" />
              <PropertyGroup title={t('marketplace.licensed.requested.groups.alreadyActive')} properties={result?.alreadyActive ?? []} testId="licensed-group-active" />
              <PropertyGroup title={t('marketplace.licensed.requested.groups.notDone')} properties={result?.notDone ?? []} testId="licensed-group-not-done" />
              <PropertyGroup
                title={t('marketplace.licensed.requested.groups.notLinked')}
                properties={result?.notLinked ?? []}
                note={t('marketplace.licensed.requested.linkFirst')}
                testId="licensed-group-not-linked"
              />
            </MarketplaceList>
          ) : null}
          {result && result.notDone.length > 0 ? (
            <MarketplaceNotice tone="warning" testId="licensed-not-done-note">{t('marketplace.licensed.requested.notDone')}</MarketplaceNotice>
          ) : null}
          {firstNotLinked ? (
            <MarketplaceNotice
              tone="warning"
              testId="licensed-not-linked-note"
              action={
                <Button asChild variant="outline" size="sm" className="max-md:min-h-11">
                  <Link to={journey(firstNotLinked.id)} data-testid="licensed-channels-link">{t('activationJourney.openPreparation')}</Link>
                </Button>
              }
            >
              {t('marketplace.licensed.requested.notLinked')}
            </MarketplaceNotice>
          ) : null}
          {outcome === 'nothingToAsk' && result?.notLinked.length === 0 && result.notDone.length === 0 ? (
            <p data-testid="licensed-nothing-to-ask">{t('marketplace.licensed.requested.nothingToAsk')}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t('marketplace.licensed.requested.whatNext.daily')}</p>
        </div>
      </WizardOutcome>
    </div>
  );
}
