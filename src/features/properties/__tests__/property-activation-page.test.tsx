import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ActivationServicesState, PropertyConnectionState } from '@/api/property-activation.api';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { PropertyActivationPage } from '../property-activation-page';

const reads = vi.hoisted(() => ({ canWrite: true, catalog: vi.fn(), detail: vi.fn(), connections: vi.fn() }));
vi.mock('@/api/property-activation.api', () => ({
  propertyActivationServicesApi: { detail: reads.detail, connections: reads.connections },
}));

vi.mock('../property-import-review', () => ({ PropertyImportReview: () => null }));
vi.mock('../property-activation-services', () => ({ PropertyActivationServices: () => null }));

vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('@/hooks/use-feature-flags', () => ({
  useFeatureFlags: () => ({ flags: { octorateConnector: true } }),
}));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => permission.endsWith('.read') || reads.canWrite }),
}));
vi.mock('@/queries/use-properties', () => ({
  SHORT_PROPERTIES_OVERVIEW: {},
  useProperties: () => ({
    data: [
      { id: 'one', name: 'Lario', city: 'Brienno', siteVisibility: 'Published' },
      { id: 'two', name: 'Villa', city: 'Varenna', lifecycleStatus: 'NeedsAttention' },
    ],
  }),
}));
vi.mock('@/queries/use-marketplace', () => ({
  useMarketplaceCatalog: (propertyId: string) => {
    reads.catalog(propertyId);
    return {
      data: {
        groups: [{
          id: 'salesChannels',
          entries: [{ kind: 'Channel', code: '142', name: 'Booking.com', status: 'Pending', canActivate: true, connectByPropertyId: true }],
        }],
      },
    };
  },
}));

function openPage(search = '', override?: Partial<ActivationServicesState>) {
  const detail: ActivationServicesState = {
    associationStatus: 'Linked', managedByStaff: true, preparationStatus: 'Ready', preparationReason: null,
    requiredPortals: null, pendingPortals: [], complianceAvailable: false, complianceApplies: false, ...override,
  };
  const rows: PropertyConnectionState[] = ['one', 'two'].map(propertyId => ({
    propertyId, associationStatus: detail.associationStatus!, preparationStatus: detail.preparationStatus,
    preparationReason: detail.preparationReason ?? null, lastCheckedAt: detail.lastCheckedAt ?? null,
    synced: detail.sync?.ready ?? false,
  }));
  reads.detail.mockResolvedValue(detail);
  reads.connections.mockResolvedValue(rows);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['property-activation-connections'], rows);
  for (const id of ['one', 'two']) client.setQueryData(['property-activation-services', id], detail);
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[`/app/short-rent/activation${search}`]}>
      <PropertyActivationPage />
    </MemoryRouter></QueryClientProvider>,
  );
}

describe('property activation overview', () => {
  it('keeps the search on return and scopes the catalog to the chosen property', () => {
    reads.canWrite = true;
    reads.catalog.mockClear();
    openPage('?propertyId=outside-scope');

    expect(reads.catalog).not.toHaveBeenCalled();
    const search = screen.getByRole('searchbox', { name: i18n.t('activationJourney.search') });
    fireEvent.change(search, { target: { value: 'Brienno' } });
    expect(screen.queryByRole('link', { name: /Villa/ })).not.toBeInTheDocument();
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(screen.getByRole('link', { name: /Lario/ })).toHaveFocus();
    fireEvent.keyDown(search, { key: 'Enter' });

    const property = screen.getByRole('region', { name: 'Lario' });
    expect(reads.catalog).toHaveBeenLastCalledWith('one');
    expect(within(property).getByText(i18n.t('activationJourney.published'))).toBeInTheDocument();
    const setup = within(property).getByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) });
    expect(setup.closest('li')?.querySelector('[data-brand-logo="Booking.com"] img')).toHaveAttribute('src', '/integrations/ota/booking-com.svg');
    const destination = new URL(setup.getAttribute('href')!, window.location.origin);
    expect(destination.pathname).toBe('/app/short-rent/marketplace/activate/channel/142');
    expect(destination.searchParams.get('propertyId')).toBe('one');
    expect(destination.searchParams.get('returnTo')).toBe('/app/short-rent/activation?propertyId=one&q=Brienno');
    expect(screen.getByRole('link', { name: i18n.t('activationJourney.back') })).toHaveAttribute('href', '/app/short-rent/activation?q=Brienno');
  });

  it('reports the refused verification before listing portals, preserves the way back and suppresses access requests', () => {
    reads.canWrite = true;
    const back = '/app/short-rent/marketplace/activate/channel/142?propertyId=one';
    openPage('?' + new URLSearchParams({ propertyId: 'one', returnTo: back }), {
      associationStatus: 'Unlinked', preparationStatus: 'WaitingForLicense',
      preparationReason: 'AccessRefused', lastCheckedAt: '2026-12-03T07:30:00Z',
    });
    const property = screen.getByRole('region', { name: 'Lario' });
    expect(within(property).getByText(i18n.t('octorate.connect.staffPreparation.reasons.AccessRefused'))).toBeInTheDocument();
    const headings = within(property).getAllByRole('heading').map(el => el.textContent);
    expect(headings.indexOf(i18n.t('activationJourney.preparation.title'))).toBeLessThan(headings.indexOf(i18n.t('activationJourney.channels')));
    expect(within(property).queryByRole('link', { name: i18n.t('activationJourney.preparation.haveAccount') })).not.toBeInTheDocument();
    expect(within(property).queryByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: i18n.t('activationJourney.returnToSetup') })).toHaveAttribute('href', back);
  });

  it('shows the reported license and room data in property details while channel setup is waiting', () => {
    reads.canWrite = true;
    openPage('?propertyId=two', {
      associationStatus: 'Unlinked', preparationStatus: 'WaitingForLicense', preparationReason: 'LicensePending',
      accommodationVerifiedAt: '2026-12-03T09:30:00Z', verifiedLicenseTier: 'BASIC',
      verifiedLicenseExpiry: '2026-11-20', inventoryRoomCount: 2, licenseBlockReason: 'Expired',
    });
    const details = within(screen.getByRole('region', { name: 'Villa' }));
    expect(details.getByText('BASIC')).toBeInTheDocument();
    expect(details.getByText(i18n.t('octorate.connect.staffPreparation.reasons.LicensePending'))).toBeInTheDocument();
    expect(details.queryByRole('link', { name: i18n.t('activationJourney.preparation.haveAccount') })).not.toBeInTheDocument();
    expect(details.queryByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) })).not.toBeInTheDocument();
  });

  it('shows progress without setup actions in read-only scope', () => {
    reads.canWrite = false;
    openPage('?propertyId=two');

    const property = screen.getByRole('region', { name: 'Villa' });
    expect(within(property).getByText(i18n.t('activationJourney.needsAttention'))).toBeInTheDocument();
    expect(within(property).getByText('Booking.com')).toBeInTheDocument();
    expect(within(property).queryByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) })).not.toBeInTheDocument();
  });

  it('marks a house in sync with Octorate as ready and leaves messages to the host', () => {
    reads.canWrite = true;
    openPage('?propertyId=one', {
      sync: {
        ready: true,
        messages: 'chatNotLicensed',
        steps: [
          { key: 'structure', state: 'done' }, { key: 'room', state: 'done' },
          { key: 'calendar', state: 'done' }, { key: 'bookings', state: 'done' },
        ],
      },
    });

    const property = within(screen.getByRole('region', { name: 'Lario' }));
    expect(property.getByText(i18n.t('activationJourney.sync.ready'))).toBeInTheDocument();
    const steps = property.getByRole('list', { name: i18n.t('activationJourney.sync.title') });
    expect(within(steps).getAllByRole('listitem').map(item => item.textContent)).toEqual(
      ['structure', 'room', 'calendar', 'bookings'].map(key => i18n.t(`activationJourney.sync.steps.${key}.done`)),
    );
    expect(property.getByText(i18n.t('activationJourney.sync.messages.chatNotLicensed'))).toBeInTheDocument();
    expect(property.getByText(i18n.t('activationJourney.sync.next.ready'))).toBeInTheDocument();
    expect(property.getByText(i18n.t('activationJourney.channelsIntro.ready'))).toBeInTheDocument();
    expect(property.getByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) })).toBeInTheDocument();
    expect(screen.getAllByText(i18n.t('activationJourney.connectionList.ready')).length).toBeGreaterThan(0);
  });

  it('calls a house linked until it is in sync with Octorate, and opens the OTA channels only then', () => {
    reads.canWrite = true;
    openPage('?propertyId=one', {
      sync: {
        ready: false,
        messages: 'pending',
        steps: [
          { key: 'structure', state: 'done' }, { key: 'room', state: 'done' },
          { key: 'calendar', state: 'pending' }, { key: 'bookings', state: 'pending' },
        ],
      },
    });

    const property = within(screen.getByRole('region', { name: 'Lario' }));
    expect(property.getByText(i18n.t('activationJourney.sync.inProgress'))).toBeInTheDocument();
    expect(property.queryByText(i18n.t('activationJourney.sync.ready'))).not.toBeInTheDocument();
    expect(property.getByText(i18n.t('activationJourney.sync.next.waiting'))).toBeInTheDocument();
    expect(property.getByText(i18n.t('activationJourney.channelsIntro.waiting'))).toBeInTheDocument();
    expect(property.getByText('Booking.com')).toBeInTheDocument();
    expect(property.queryByRole('link', { name: i18n.t('activationJourney.openChannel', { name: 'Booking.com' }) })).not.toBeInTheDocument();
    expect(screen.getAllByText(i18n.t('activationJourney.connectionList.linked')).length).toBeGreaterThan(0);
  });
});
