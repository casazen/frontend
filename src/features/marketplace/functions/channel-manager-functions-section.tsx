import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMarketplaceCatalog } from '@/queries/use-marketplace';
import { MarketplaceCards } from '../components/marketplace-group';
import { MarketplaceEntryCard } from '../components/marketplace-entry-card';
import { MarketplaceEntryDrawer } from '../components/marketplace-entry-drawer';
import { channelManagerAvailable, findMarketplaceGroup } from '../lib/marketplace-entry';

// The functions are modules of the channel manager's license, so they are configured with the channels, not bought in the Marketplace.
export function ChannelManagerFunctionsSection() {
  const { flags } = useFeatureFlags();
  return flags.octorateConnector ? <LicensedFunctions /> : null;
}

function LicensedFunctions() {
  const { t } = useTranslation();
  const catalog = useMarketplaceCatalog(undefined);
  const data = catalog.data;
  const entries = data && channelManagerAvailable(data) ? (findMarketplaceGroup(data, 'channelManagerFunctions')?.entries ?? []) : [];
  if (entries.length === 0) return null;

  return (
    <PlainSection title={t('marketplace.groups.channelManagerFunctions.title')} data-testid="channel-manager-functions">
      <p className="text-sm text-foreground/70">{t('marketplace.groups.channelManagerFunctions.description')}</p>
      <MarketplaceCards rows>
        {entries.map((entry) => (
          <MarketplaceEntryCard key={`${entry.kind}:${entry.code}`} entry={entry} />
        ))}
      </MarketplaceCards>
      <MarketplaceEntryDrawer />
    </PlainSection>
  );
}
