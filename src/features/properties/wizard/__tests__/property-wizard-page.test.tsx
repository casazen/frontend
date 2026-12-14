import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { useListingStatus } from '@/queries/use-listing-status';
import type { ListingChannelStatus } from '@/types';
import { PropertyWizardPage } from '../property-wizard-page';

const { flags, listingStatus } = vi.hoisted(() => ({
  flags: { octorateConnector: true },
  listingStatus: { data: undefined as unknown, isError: false, isLoading: false },
}));

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: () => null }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags, isLoading: false }) }));
vi.mock('@/queries/use-properties', () => ({
  useProperty: () => ({ data: { id: 'p1', name: 'Casa', rentalMode: 'Short', address: 'Via Roma 1', city: 'Como', maxGuests: 2 }, isError: false }),
}));
vi.mock('@/features/compliance/use-compliance', () => ({
  useComplianceActivation: () => ({ data: { complianceStatus: 'Pending', steps: [] }, isError: false }),
}));
vi.mock('@/queries/use-listing-status', () => ({ useListingStatus: vi.fn(() => listingStatus) }));
vi.mock('../use-wizard-listing-seed', () => ({
  useWizardListingSeed: () => ({ seed: { rooms: [], stayDiscounts: [], siteProfile: null, photoMeta: [] }, failed: false, error: null, retry: vi.fn() }),
}));
vi.mock('../property-wizard', () => ({
  PropertyWizard: (props: { onlySteps?: string[]; initialStepId?: string }) => (
    <pre data-testid="wizard-props">{JSON.stringify({ onlySteps: props.onlySteps ?? null, initialStepId: props.initialStepId ?? null })}</pre>
  ),
}));

const row = (channel: string, missing: string[] = []): ListingChannelStatus => ({
  channel,
  status: 'Published',
  completeness: 100,
  missing,
  lastSyncedAt: null,
  syncLagSeconds: null,
  syncAlert: false,
  errorCode: null,
  reason: null,
  reasonDetail: null,
  changedOutside: [],
});

const onChannels = (...rows: ListingChannelStatus[]) => {
  listingStatus.data = { propertyId: 'p1', channels: rows, cinNotSentTo: [] };
  listingStatus.isError = false;
};

const open = (search = '?propertyId=p1') =>
  render(
    <MemoryRouter initialEntries={[`/app/short-rent/properties/create${search}`]}>
      <PropertyWizardPage />
    </MemoryRouter>,
  );

const handedOver = () => JSON.parse(screen.getByTestId('wizard-props').textContent ?? '{}') as { onlySteps: string[] | null; initialStepId: string | null };

it('resumes the same local property without requesting channel status during preparation', () => {
  flags.octorateConnector = true;
  onChannels(row('booking_xml', ['descriptions']));
  open('?propertyId=p1&prepareStructure=1');

  expect(handedOver().onlySteps).toBeNull();
  expect(useListingStatus).toHaveBeenLastCalledWith('p1', { enabled: false });
  expect(screen.queryByTestId('property-wizard-imported')).not.toBeInTheDocument();
});

describe('PropertyWizardPage: a listing that is already on the channels (NF-29)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    flags.octorateConnector = true;
    onChannels(row('booking_xml', ['descriptions', 'prices']));
  });

  it('opensOnTheStepsThatLackData_ThenTheChannelsAndTheEnd_WithASwitchForTheRest', () => {
    open();

    expect(handedOver()).toEqual({ onlySteps: ['descriptions', 'prices', 'channels', 'finish'], initialStepId: 'descriptions' });
    expect(screen.getByTestId('property-wizard-imported')).toHaveTextContent('ti mostriamo solo i passi in cui manca qualcosa');

    fireEvent.click(screen.getByTestId('property-wizard-show-all'));

    expect(handedOver().onlySteps).toBeNull();
    expect(screen.getByTestId('property-wizard-imported')).toHaveTextContent('Stai vedendo tutti i passi');
  });

  it('aCinThatIsMissing_IsFixedInTheLastStep_TheBaseTheServerFilesItUnderIsNotOpened', () => {
    // The property of this test has no CIN. The channel is left to fix for it alone, and the server names `base` for it.
    onChannels({ ...row('booking_xml', ['base']), status: 'ToFix', errorCode: 'listing_cin_missing' });
    open();

    expect(handedOver()).toEqual({ onlySteps: ['channels', 'finish'], initialStepId: 'channels' });
  });

  it('theStepNamedInTheAddress_IsKept_TheListStaysTheSame', () => {
    open('?propertyId=p1&step=rules');

    expect(handedOver()).toEqual({ onlySteps: ['descriptions', 'prices', 'channels', 'finish'], initialStepId: null });
  });

  it('noChannelYet_TheWizardOpensWhole_WithNoNotice', () => {
    onChannels();
    open();

    expect(handedOver().onlySteps).toBeNull();
    expect(screen.queryByTestId('property-wizard-imported')).not.toBeInTheDocument();
  });

  it('theStatusCannotBeRead_TheWizardOpensWholeAsItAlwaysDid', () => {
    listingStatus.data = undefined;
    listingStatus.isError = true;
    open();

    expect(handedOver().onlySteps).toBeNull();
    expect(screen.queryByTestId('property-wizard-imported')).not.toBeInTheDocument();
  });

  it('connectorOff_TheWizardOpensWhole_NoMatterWhatTheStatusWouldSay', () => {
    flags.octorateConnector = false;
    open();

    expect(handedOver().onlySteps).toBeNull();
    expect(screen.queryByTestId('property-wizard-imported')).not.toBeInTheDocument();
  });
});
