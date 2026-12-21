import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { ChannelsPage } from '../channels-page';

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: () => null }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));
vi.mock('@/queries/use-property-ical', () => ({
  useCalendarOverview: () => ({
    data: { properties: [{ propertyId: 'p-1', propertyName: 'Casa', feeds: [] }], syncEveryMinutes: 30, staleAfterMinutes: 180 },
    dataUpdatedAt: 0,
  }),
  useSyncCalendarFeed: () => ({}),
}));

describe('ChannelsPage iCal help', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });
  afterEach(cleanup);

  it.each([
    { otaPartnerApi: false, isLoading: false, isError: false, note: true },
    { otaPartnerApi: true, isLoading: false, isError: false, note: false },
    { otaPartnerApi: false, isLoading: true, isError: false, note: false },
    { otaPartnerApi: false, isLoading: false, isError: true, note: false },
  ])('keeps both guides and reports only a known disabled direct connection %o', ({ otaPartnerApi, isLoading, isError, note }) => {
    render(
      <MemoryRouter>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, otaPartnerApi }, isLoading, isError }}>
          <ChannelsPage />
        </FeatureFlagsContext.Provider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: i18n.t('helpTip.labelFor', { title: i18n.t('channels.crossTitle') }) }));
    expect(screen.getByRole('link', { name: i18n.t('ical.helpLink') })).toHaveAttribute('href', '/help/ical');
    expect(screen.getByRole('link', { name: i18n.t('manual.open') })).toHaveAttribute('href',
      '/guida/canali-channel-manager.html#evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical');
    expect(screen.getByText(i18n.t('channels.crossHint'))).toBeVisible();
    expect(!!screen.queryByText(i18n.t('channels.help.noDirect'))).toBe(note);
  });
});
