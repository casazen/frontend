import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlainSection, StatStrip, StatTile } from '@/components/shared/calm';
import { LONG_RENT_PROPERTIES_PATH } from '@/features/properties/long-rent/paths';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { LongRentLeaseCounters } from '@/types';
import { contractGroups } from './overview-model';

const LEASES_PATH = '/app/long-rent/leases';

export function ContractGroups({ leases }: { leases: LongRentLeaseCounters }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  // The list of every lease exists with the unified navigation; without it the address leads to the properties.
  const allLeases = useFeatureFlags().flags.unifiedNavigation;
  const properties = hasPermission('long-rent', 'property.read');
  const action = allLeases
    ? { actionLabel: t('longRentOverview.contracts.all'), href: LEASES_PATH }
    : properties
      ? { actionLabel: t('longRentOverview.contracts.openProperties'), href: LONG_RENT_PROPERTIES_PATH }
      : {};

  return (
    <PlainSection className="min-w-0" title={t('longRentOverview.contracts.title')} {...action} data-testid="long-rent-contracts">
      <StatStrip pairsOnPhone label={t('longRentOverview.contracts.title')}>
        {contractGroups(leases).map((group) => (
          <StatTile key={group.chip} label={t(group.labelKey)} value={group.count} delta={t(group.hintKey)} />
        ))}
      </StatStrip>
      {allLeases && properties ? (
        <Link to={LONG_RENT_PROPERTIES_PATH} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text hover:underline">
          {t('longRentOverview.contracts.openProperties')} →
        </Link>
      ) : null}
    </PlainSection>
  );
}
