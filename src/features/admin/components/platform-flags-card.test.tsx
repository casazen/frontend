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
  it.each(['it', 'en'])('expands descriptions independently without changing the feature states in %s', async (locale) => {
    await i18n.changeLanguage(locale);
    renderCard();
    const summary = i18n.t('admin.integrations.flags.summary', { enabled: 1, total: Object.keys(flags).length });
    const enabled = `otaPartnerApi ${i18n.t('admin.integrations.flags.on')}`;
    const disabled = `agencyTier ${i18n.t('admin.integrations.flags.off')}`;
    const first = screen.getByRole('button', { name: enabled, expanded: false });
    const second = screen.getByRole('button', { name: disabled, expanded: false });
    expect(screen.getByText(summary)).toBeVisible();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();

    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('region', { name: enabled });
    expect(panel).toHaveAttribute('id', first.getAttribute('aria-controls'));
    expect(panel).toHaveTextContent(i18n.t('admin.integrations.flags.details.otaPartnerApi'));

    fireEvent.click(second);
    expect(screen.getByRole('region', { name: disabled })).toHaveTextContent(i18n.t('admin.integrations.flags.details.agencyTier'));
    expect(panel).toBeVisible();
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(panel).not.toBeVisible();
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(summary)).toBeVisible();
  });

  it('keeps keyboard navigation in alphabetical order and describes unknown keys with a localized fallback', async () => {
    await i18n.changeLanguage('it');
    renderCard();
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.querySelector('code')?.textContent)).toEqual(['agencyTier', 'futureFeature', 'otaPartnerApi']);
    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: 'ArrowDown' });
    expect(buttons[1]).toHaveFocus();
    fireEvent.keyDown(buttons[1], { key: 'Home' });
    expect(buttons[0]).toHaveFocus();
    fireEvent.click(buttons[1]);
    expect(screen.getByRole('region')).toHaveTextContent(i18n.t('admin.integrations.flags.unavailable'));
  });

  it('shows loading and a retryable error instead of reporting all features as disabled', async () => {
    await i18n.changeLanguage('it');
    const read = vi.spyOn(featuresApi, 'getFeatures').mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ otaPartnerApi: true });
    renderCard(true);
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('admin.integrations.flags.loading'));
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('admin.integrations.flags.loadError'));
    expect(screen.queryByText('otaPartnerApi')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    const name = await screen.findByText('otaPartnerApi', undefined, { timeout: 3000 });
    expect(name.closest('button')).toHaveAccessibleName(`otaPartnerApi ${i18n.t('admin.integrations.flags.on')}`);
    expect(read).toHaveBeenCalledTimes(2);
  });
});
