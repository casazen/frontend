import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMarketplaceActive } from '@/queries/use-marketplace';
import { listedIntegrations } from './active-model';
import { useIntegrations } from './use-integrations';

/** As many as the rows of the list of the integrations in «Attivi»: the number on the tab and the list never disagree. */
export function useActiveCount(): number {
  const active = useMarketplaceActive(undefined);
  const connectorOn = useFeatureFlags().flags.octorateConnector;
  const builtIn = useIntegrations().filter((integration) => integration.status === 'active').length;
  return builtIn + (active.isError ? 0 : listedIntegrations(active.data?.integrations, connectorOn).length);
}
