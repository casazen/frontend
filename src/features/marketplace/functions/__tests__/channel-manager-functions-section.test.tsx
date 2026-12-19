import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { MarketplaceCatalogEntry, MarketplaceCatalogResponse } from '@/types';
import { ChannelManagerFunctionsSection } from '../channel-manager-functions-section';

const hooks = vi.hoisted(() => ({ catalog: vi.fn(), entry: vi.fn() }));

vi.mock('@/queries/use-marketplace', () => ({
  useMarketplaceCatalog: (propertyId?: string) => hooks.catalog(propertyId),
  useMarketplaceEntry: () => hooks.entry(),
}));

const BASE = {
  logoUrl: null,
  cost: { text: null, invoicedBy: 'Unknown' },
  status: 'NotActive',
  statusScope: 'Property',
  canActivate: true,
  reason: null,
} as const;

const CHAT: MarketplaceCatalogEntry = { ...BASE, kind: 'LicensedFunction', code: 'chat', name: 'TEST Chat', benefit: 'Talk to the guests.', status: 'Pending' };
const PRICING: MarketplaceCatalogEntry = { ...BASE, kind: 'LicensedFunction', code: 'rms', name: 'TEST Pricing', benefit: 'Sets the prices.' };
const LOCKED: MarketplaceCatalogEntry = {
  ...BASE, kind: 'LicensedFunction', code: 'rateChecker', name: 'TEST Checker', benefit: 'Checks the rates.', canActivate: false, reason: 'not_in_your_plan',
};

function catalog(octorate = { enabled: true, connected: true }): MarketplaceCatalogResponse {
  return { octorate, groups: [{ id: 'channelManagerFunctions', unchangedFlow: false, entries: [CHAT, PRICING, LOCKED] }] };
}

function renderSection(octorateConnector = true) {
  return render(
    <I18nextProvider i18n={i18n}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, octorateConnector }, isLoading: false, isError: false }}>
        <MemoryRouter initialEntries={['/app/short-rent/channels']}>
          <ChannelManagerFunctionsSection />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </I18nextProvider>,
  );
}

describe('ChannelManagerFunctionsSection', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    hooks.catalog.mockReturnValue({ data: catalog(), isPending: false, isError: false });
    hooks.entry.mockReturnValue({ data: undefined, isLoading: true, isError: false, error: null, refetch: vi.fn() });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('ChannelManagerFunctionsSection_Connected_ListsTheLicenseFunctionsWithTheirStatusAndTheRequest', () => {
    renderSection();

    const section = screen.getByTestId('channel-manager-functions');
    expect(within(section).getByRole('heading', { name: 'Funzioni del tuo channel manager' })).toBeInTheDocument();
    expect(screen.getByTestId('marketplace-entry-LicensedFunction-chat-status')).toHaveTextContent('In attesa');
    expect(screen.getByTestId('marketplace-entry-LicensedFunction-chat-action')).toHaveTextContent('Gestisci');
    const request = screen.getByTestId('marketplace-entry-LicensedFunction-rms-action');
    expect(request).toHaveAccessibleName(/^Prepara richiesta per /);
    const target = new URL(request.getAttribute('href')!, 'http://localhost');
    expect(target.pathname).toBe('/app/short-rent/marketplace/request/rms');
    expect(target.searchParams.get('returnTo')).toBe('/app/short-rent/channels');
    expect(hooks.catalog).toHaveBeenCalledWith(undefined);
  });

  it('ChannelManagerFunctionsSection_CannotBeActivated_HasNoButtonAndSaysWhy', () => {
    renderSection();

    const locked = screen.getByTestId('marketplace-entry-LicensedFunction-rateChecker');
    expect(within(locked).queryByTestId('marketplace-entry-LicensedFunction-rateChecker-action')).not.toBeInTheDocument();
    expect(within(locked).getByTestId('marketplace-entry-LicensedFunction-rateChecker-reason')).toHaveTextContent('Al momento non si può attivare da qui.');
    expect(within(locked).getByRole('button', { name: 'Dettagli di TEST Checker' })).toBeInTheDocument();
  });

  it.each([
    ['not connected', { enabled: true, connected: false }],
    ['not available', { enabled: false, connected: false }],
  ])('ChannelManagerFunctionsSection_ChannelManager_%s_ShowsNothing', (_name, octorate) => {
    hooks.catalog.mockReturnValue({ data: catalog(octorate), isPending: false, isError: false });
    renderSection();

    expect(screen.queryByTestId('channel-manager-functions')).not.toBeInTheDocument();
  });

  it('ChannelManagerFunctionsSection_ConnectorFlagOff_ReadsNothing', () => {
    renderSection(false);

    expect(screen.queryByTestId('channel-manager-functions')).not.toBeInTheDocument();
    expect(hooks.catalog).not.toHaveBeenCalled();
  });
});
