import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { featuresApi } from '@/api/features.api';
import type { FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { FeatureFlagsProvider } from '@/contexts/feature-flags-provider';
import i18n from '@/i18n/config';
import { FlagsCard } from './platform-flags-card';

const flags: Partial<FeatureFlags> & { futureFeature?: boolean } = { otaPartnerApi: true, futureFeature: false, agencyTier: false };

function renderCard(live = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      {live ? (
        <FeatureFlagsProvider><FlagsCard /></FeatureFlagsProvider>
      ) : (
        <FeatureFlagsContext.Provider value={{ flags: flags as FeatureFlags, isLoading: false }}><FlagsCard /></FeatureFlagsContext.Provider>
      )}
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('FlagsCard', () => {
  it.each(['it', 'en'])('lists the active features first, each with its description and state, in %s', async (locale) => {
    await i18n.changeLanguage(locale);
    renderCard();
    expect(screen.getByText(i18n.t('admin.integrations.flags.summary', { enabled: 1, total: 3 }))).toBeVisible();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.querySelector('code')?.textContent)).toEqual(['Features__OtaPartnerApi', 'Features__AgencyTier', 'Features__FutureFeature']);
    expect(rows[0]).toHaveTextContent(i18n.t('admin.integrations.flags.details.otaPartnerApi'));
    expect(rows[0]).toHaveTextContent(i18n.t('admin.integrations.flags.on'));
    expect(rows[1]).toHaveTextContent(i18n.t('admin.integrations.flags.off'));
    expect(rows[2]).toHaveTextContent(i18n.t('admin.integrations.flags.unavailable'));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the first features and the rest on request', async () => {
    await i18n.changeLanguage('it');
    const many = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`feature${index}`, false]));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FeatureFlagsContext.Provider value={{ flags: many as unknown as FeatureFlags, isLoading: false }}><FlagsCard /></FeatureFlagsContext.Provider>
      </QueryClientProvider>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('admin.integrations.flags.showAll', { total: 10 }) }));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
  });

  it('shows loading and a retryable error instead of reporting all features as disabled', async () => {
    await i18n.changeLanguage('it');
    const read = vi.spyOn(featuresApi, 'getFeatures').mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ otaPartnerApi: true });
    renderCard(true);
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('admin.integrations.flags.loading'));
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('admin.integrations.flags.loadError'));
    expect(screen.queryByText('OtaPartnerApi')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    const name = await screen.findByText('OtaPartnerApi', undefined, { timeout: 3000 });
    expect(name.closest('li')).toHaveTextContent(i18n.t('admin.integrations.flags.on'));
    expect(read).toHaveBeenCalledTimes(2);
  });
});
