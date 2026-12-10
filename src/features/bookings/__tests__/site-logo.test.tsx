import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { ChannelBadge } from '@/features/messages/components/channel-badge';
import { CrmChannelChips } from '@/features/crm/lib/crm-channel';
import i18n from '@/i18n/config';
import type { BookingListItem, Org } from '@/types';
import { useBookingsList } from '../bookings-list';
import { AgencyLogoProvider } from '../components/agency-logo-provider';
import { ChannelLogo } from '../components/channel-logo';
import { AgencyLogoContext, agencyLogoOf, CASAZEN_BRAND, siteLogoOf } from '../lib/site-logo';
import { toHostCalendarEvents } from '../lib/host-calendar';

const mockOrg = vi.hoisted(() => ({ current: null as Org | null }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ org: mockOrg.current }) }));

const AGENCY_LOGO = 'https://cdn.example.com/branding/quokka-logo.png';
const CASAZEN_LOGO = '/brand/lockup.svg';
const handlers = { accept: vi.fn(), arrival: vi.fn(), decline: vi.fn(), cancel: vi.fn(), sendLink: vi.fn() };

const item = (overrides: Partial<BookingListItem> = {}): BookingListItem => ({
  id: 'b0c1d2e3-0000-4000-8000-000000000005',
  bookingCode: 'ABCDE-12345',
  propertyId: 'property-1',
  propertyName: 'Casa Mare',
  userId: 'auth0|host',
  checkInDate: '2027-10-01T00:00:00Z',
  checkOutDate: '2027-10-05T00:00:00Z',
  numberOfGuests: 2,
  totalPrice: 462,
  currency: 'EUR',
  status: 'Confirmed',
  source: 'Direct',
  channel: 'Direct',
  paymentState: 'None',
  guest: { firstName: 'Mario', lastName: 'Rossi', email: 'mario@example.com', phone: '', country: 'IT' },
  createdAt: '2027-09-24T08:00:00Z',
  updatedAt: '2027-09-24T08:00:00Z',
  ...overrides,
});

function withAgencyLogo(logo: string | null) {
  return ({ children }: { children: ReactNode }) => <AgencyLogoContext.Provider value={logo}>{children}</AgencyLogoContext.Provider>;
}

function renderChannelCell(row: BookingListItem, logo: string | null) {
  const wrapper = withAgencyLogo(logo);
  const list = renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers }), { wrapper }).result.current;
  const column = list.columns.find((candidate) => candidate.id === 'channel');
  if (!column) throw new Error('the list has no channel column');
  return render(<>{column.render(row, {} as never)}</>, { wrapper });
}

const pictures = (container: HTMLElement) => Array.from(container.querySelectorAll('img')).map((img) => img.getAttribute('src'));

beforeEach(async () => {
  mockOrg.current = null;
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
});

describe('siteLogoOf', () => {
  it('siteLogoOf_AgencySite_IsTheLogoOfTheAgency', () => {
    expect(siteLogoOf('AgencySite', AGENCY_LOGO)).toEqual({ brand: null, src: AGENCY_LOGO });
  });

  it('siteLogoOf_AgencySiteOfAnOrgWithNoLogo_IsNothing_TheWordsStay', () => {
    expect(siteLogoOf('AgencySite', null)).toBeNull();
  });

  it('siteLogoOf_CasaZenSite_IsTheLogoOfCasaZen_WhateverTheAgencyHas', () => {
    expect(siteLogoOf('CasaZenSite', AGENCY_LOGO)).toEqual({ brand: CASAZEN_BRAND, src: null });
    expect(siteLogoOf('CasaZenSite', null)).toEqual({ brand: CASAZEN_BRAND, src: null });
  });

  it.each([['Portal'], ['Manual'], [null], [undefined], ['Elsewhere']])('siteLogoOf_%s_IsNothing_ThePortalKeepsItsOwnLogo', (origin) => {
    expect(siteLogoOf(origin, AGENCY_LOGO)).toBeNull();
  });
});

describe('agencyLogoOf', () => {
  it('agencyLogoOf_HttpsLogo_IsKept', () => {
    expect(agencyLogoOf({ logoUrl: AGENCY_LOGO })).toBe(AGENCY_LOGO);
  });

  it.each([['http://cdn.example.com/logo.png'], ['javascript:alert(1)'], ['not a url'], [''], [null], [undefined]])(
    'agencyLogoOf_%s_IsNeverLoaded',
    (logoUrl) => {
      expect(agencyLogoOf({ logoUrl })).toBeNull();
    },
  );

  it('agencyLogoOf_NoOrg_IsNothing', () => {
    expect(agencyLogoOf(null)).toBeNull();
  });
});

describe('ChannelLogo', () => {
  it('ChannelLogo_BookingFromTheAgencySite_ShowsTheLogoOfTheAgency', () => {
    const { container } = render(<ChannelLogo brand="Direct" origin="AgencySite" label="Sito diretto" fallback="Sito diretto" />, { wrapper: withAgencyLogo(AGENCY_LOGO) });

    expect(pictures(container)).toEqual([AGENCY_LOGO]);
    expect(screen.getByText('Sito diretto')).toHaveClass('sr-only');
  });

  it('ChannelLogo_BookingFromCasaZensSite_ShowsTheLogoOfCasaZen', () => {
    const { container } = render(<ChannelLogo brand="Direct" origin="CasaZenSite" label="Sito diretto" fallback="Sito diretto" />, { wrapper: withAgencyLogo(AGENCY_LOGO) });

    expect(pictures(container)).toEqual([CASAZEN_LOGO]);
    expect(container.querySelector('[data-brand-logo]')).toHaveAttribute('data-brand-logo', CASAZEN_BRAND);
  });

  it('ChannelLogo_AgencySiteOfAnOrgWithNoLogo_KeepsTheWords', () => {
    const { container } = render(<ChannelLogo brand="Direct" origin="AgencySite" label="Sito diretto" fallback={<span>Sito diretto</span>} />);

    expect(pictures(container)).toEqual([]);
    expect(screen.getByText('Sito diretto')).not.toHaveClass('sr-only');
  });

  it('ChannelLogo_BookingOfAPortal_KeepsTheLogoOfThePortal', () => {
    const { container } = render(<ChannelLogo brand="Airbnb" origin="Portal" label="Airbnb" />, { wrapper: withAgencyLogo(AGENCY_LOGO) });

    expect(pictures(container)).toEqual(['/integrations/ota/airbnb.svg']);
  });
});

describe('AgencyLogoProvider', () => {
  it('AgencyLogoProvider_OrgOfTheMember_GivesItsLogoToTheChannelsBelow', () => {
    mockOrg.current = { id: 'org-1', name: 'Quokka', slug: 'quokka', planTier: 'Agency', logoUrl: AGENCY_LOGO };

    const { container } = render(
      <AgencyLogoProvider>
        <ChannelLogo brand="Direct" origin="AgencySite" label="Sito diretto" />
      </AgencyLogoProvider>,
    );

    expect(pictures(container)).toEqual([AGENCY_LOGO]);
  });
});

describe('booking list: the channel of a booking of the booking site', () => {
  it('BookingsList_DirectBookingFromTheAgencySite_ShowsOnlyTheAgencyLogo', () => {
    const { container } = renderChannelCell(item({ origin: 'AgencySite' }), AGENCY_LOGO);

    expect(pictures(container)).toEqual([AGENCY_LOGO]);
    expect(screen.queryByTestId('booking-origin-badge')).toBeNull();
  });

  it('BookingsList_DirectBookingFromCasaZensSite_ShowsOnlyTheCasaZenLogo', () => {
    const { container } = renderChannelCell(item({ origin: 'CasaZenSite' }), AGENCY_LOGO);

    expect(pictures(container)).toEqual([CASAZEN_LOGO]);
    expect(screen.queryByTestId('booking-origin-badge')).toBeNull();
  });

  it('BookingsList_DirectBookingFromTheSiteOfAnAgencyWithNoLogo_KeepsTheOriginInWords', () => {
    const { container } = renderChannelCell(item({ origin: 'AgencySite' }), null);

    expect(pictures(container)).toEqual([]);
    expect(screen.getByTestId('booking-origin-badge')).toHaveTextContent("Sito dell'agenzia");
  });

  it('BookingsList_DirectBookingOfAnOlderAnswerWithNoOrigin_KeepsTheWordsOfTheChannel', () => {
    const { container } = renderChannelCell(item({ origin: undefined }), AGENCY_LOGO);

    expect(pictures(container)).toEqual([]);
    expect(screen.getByText('Sito diretto')).toBeInTheDocument();
  });
});

describe('toHostCalendarEvents', () => {
  it('toHostCalendarEvents_Booking_CarriesItsOrigin', () => {
    const [event] = toHostCalendarEvents([
      {
        type: 'booking',
        id: 'b-1',
        propertyId: 'p-1',
        startDate: '2027-10-01T00:00:00',
        endDate: '2027-10-03T00:00:00',
        startDateUtc: '2027-09-30T22:00:00Z',
        endDateUtc: '2027-10-02T22:00:00Z',
        status: 'Confirmed',
        source: 'Direct',
        origin: 'AgencySite',
      },
    ]);

    expect(event).toMatchObject({ kind: 'booking', source: 'Direct', origin: 'AgencySite' });
  });
});

describe('direct booking logos in messages and CRM', () => {
  it.each([['CasaZenSite', CASAZEN_LOGO], ['AgencySite', AGENCY_LOGO]])('shows the booking logo for a %s conversation', (origin, logo) => {
    const { container } = render(<ChannelBadge channel="Direct" origin={origin} />, { wrapper: withAgencyLogo(AGENCY_LOGO) });
    expect(pictures(container)).toEqual([logo]);
  });

  it('shows both direct origins for a guest who used both sites', () => {
    const { container } = render(<CrmChannelChips channels={['Direct']} directOrigins={['AgencySite', 'CasaZenSite']} label="Canali" />, {
      wrapper: withAgencyLogo(AGENCY_LOGO),
    });
    expect(pictures(container)).toEqual([AGENCY_LOGO, CASAZEN_LOGO]);
  });
});
