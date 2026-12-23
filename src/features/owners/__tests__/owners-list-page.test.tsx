import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { OWNER_ONBOARDING_PATH } from '@/features/owner-accounting/owner-accounting-model';
import type { OwnerMandate, PropertyOwnerSummary } from '@/types';
import { OwnersListPage } from '../owners-list-page';

const api = vi.hoisted(() => ({ listOwners: vi.fn(), listMandates: vi.fn(), listFiscalProfiles: vi.fn() }));
vi.mock('@/api/owner-accounting.api', () => ({ ownerAccountingApi: api }));
const permissions = vi.hoisted(() => new Set<string>(['short-rent:property.read']));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    contexts: [{ contextKey: 'account', roleKey: 'org_owner' }],
    hasPermission: (context: string, permission: string) => permissions.has(`${context}:${permission}`),
  }),
}));
vi.mock('@/hooks/use-agency-plan', () => ({ useAgencyPlan: () => ({ isAgency: true, isLoading: false, failed: false, retry: vi.fn() }) }));
vi.mock('@/components/layout/page-header', async () => {
  const { Link } = await import('react-router-dom');
  return {
    PageHeader: ({ title, primary, secondary = [] }: { title: string; primary?: { label: string; to?: string }; secondary?: { label: string; to?: string }[] }) =>
      createElement('div', null, createElement('h1', null, title), primary?.to ? createElement(Link, { to: primary.to }, primary.label) : null, ...secondary.map(({ label, to }) => (to ? createElement(Link, { key: to, to }, label) : null))),
  };
});

vi.setConfig({ testTimeout: 30_000 });

const text = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);
const plain = (value: string) => value.replace(/\s/g, ' ');

const SETTLED_ID = 'aa000000-0000-4000-8000-000000000001';
const UNSETTLED_ID = 'aa000000-0000-4000-8000-000000000002';

function owner(overrides: Partial<PropertyOwnerSummary> = {}): PropertyOwnerSummary {
  return {
    id: SETTLED_ID,
    firstName: 'Marta',
    lastName: 'Rossi',
    ibanMasked: '****3456',
    propertyCount: 2,
    entityKind: 'NaturalPerson',
    settlementCurrency: 'CHF',
    mandateInForce: { id: 'mm000000-0000-4000-8000-000000000001', validFrom: '2025-01-01', validTo: null, commissionPercent: 20, commissionBase: 'GrossExclTouristTax', commissionIncludesVat: false },
    ...overrides,
  };
}

function mandate(overrides: Partial<OwnerMandate> = {}): OwnerMandate {
  return {
    id: 'mm000000-0000-4000-8000-0000000000a1',
    ownerId: UNSETTLED_ID,
    ownershipId: null,
    validFrom: '2025-01-01',
    validTo: null,
    commissionPercent: 18,
    commissionBase: 'GrossExclTouristTax',
    commissionIncludesVat: true,
    cleaningFlatRate: null,
    linenFlatRate: null,
    passthroughPaymentFees: false,
    withholdingTreatment: 'Deductible',
    monthlyFrequency: 1,
    hasDocument: false,
    createdAt: '2025-01-01T00:00:00Z',
    createdByUserId: null,
    ...overrides,
  };
}

function renderPage({ onboarding = false, fiscal = true, agencyTier = false }: { onboarding?: boolean; fiscal?: boolean; agencyTier?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  client.setQueryDefaults(['me'], { gcTime: Infinity });
  client.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: fiscal ? ['fiscal'] : [] });
  const flags = { flags: { ...DEFAULT_FEATURE_FLAGS, octorateOnboarding: onboarding, agencyTier }, isLoading: false };
  return render(
    createElement(
      FeatureFlagsContext.Provider,
      { value: flags },
      createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, createElement(OwnersListPage))),
    ),
  );
}

const rowOf = async (id: string) => {
  const rows = await screen.findAllByTestId('owner-row');
  return rows.find((row) => row.getAttribute('data-owner') === id) as HTMLElement;
};

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  api.listMandates.mockResolvedValue([]);
  permissions.clear();
  permissions.add('short-rent:property.read');
});

afterEach(() => cleanup());

describe('the list of the owners draws each row from the list itself (E13/F02/US01/T01, FIX/FE-OWNERS-ADOPT)', () => {
  it('OwnersList_ARowWithItsMandateInForceReadsNothing_AndARowWithNoneStillReadsTheVersionsOfItsMandate', async () => {
    api.listOwners.mockResolvedValue([
      owner(),
      owner({ id: UNSETTLED_ID, firstName: 'Luca', lastName: 'Bianchi', mandateInForce: null }),
    ]);
    api.listMandates.mockResolvedValue([mandate({ ownershipId: 'oo000000-0000-4000-8000-000000000001', commissionPercent: 18 })]);
    renderPage();

    const settled = await rowOf(SETTLED_ID);
    expect(within(settled).getByTestId('owner-mandate-line').textContent).toContain(plain(text('ownerMandate.vat.excluded')));
    expect(settled.querySelector('[data-state="active"]')).not.toBeNull();
    const unsettled = await rowOf(UNSETTLED_ID);
    await waitFor(() => expect(within(unsettled).getByTestId('owner-mandate-line').querySelector('[data-state="active"]')).not.toBeNull());
    expect(within(unsettled).queryByText(text('owners.row.mandateMissing'))).toBeNull();

    expect(api.listMandates).toHaveBeenCalledTimes(1);
    expect(api.listMandates).toHaveBeenCalledWith(UNSETTLED_ID);
    expect(api.listFiscalProfiles).not.toHaveBeenCalled();
  });

  it('OwnersList_ARowWithNoMandateAnywhere_SaysTheMandateIsMissing_AfterReadingItsVersions', async () => {
    api.listOwners.mockResolvedValue([owner({ id: UNSETTLED_ID, mandateInForce: null })]);
    api.listMandates.mockResolvedValue([]);
    renderPage();

    const row = await rowOf(UNSETTLED_ID);
    await waitFor(() => expect(within(row).getByText(text('owners.row.mandateMissing'))).toBeInTheDocument());
    expect(api.listMandates).toHaveBeenCalledWith(UNSETTLED_ID);
  });

  it('OwnersList_ARowWhoseVersionsCouldNotBeRead_SaysSoAndNeverThatTheMandateIsMissing', async () => {
    api.listOwners.mockResolvedValue([owner({ id: UNSETTLED_ID, mandateInForce: null })]);
    api.listMandates.mockRejectedValue(new Error('network'));
    renderPage();

    const row = await rowOf(UNSETTLED_ID);
    await waitFor(() => expect(within(row).getByRole('alert')).toHaveTextContent(text('owners.row.mandateError')));
    expect(within(row).queryByText(text('owners.row.mandateMissing'))).toBeNull();
    api.listMandates.mockResolvedValue([mandate()]);
    fireEvent.click(within(row).getByRole('button', { name: text('shared.errorState.retry') }));
    await waitFor(() => expect(row.querySelector('[data-state="active"]')).not.toBeNull());
  });

  it('OwnersList_TheKindTheCurrencyAndThePropertiesAreTheOnesOfTheList', async () => {
    api.listOwners.mockResolvedValue([
      owner(),
      owner({ id: UNSETTLED_ID, entityKind: 'LegalEntity', settlementCurrency: null, propertyCount: 1 }),
      owner({ id: 'aa000000-0000-4000-8000-000000000003', entityKind: null, settlementCurrency: null, propertyCount: 0 }),
    ]);
    renderPage();

    const first = await rowOf(SETTLED_ID);
    const line = (row: HTMLElement) => plain(within(row).getByTestId('owner-profile-line').textContent ?? '');
    expect(line(first)).toBe(plain(`${text('owners.row.kindAndCurrency', { kind: text('ownerProfile.options.entityKind.NaturalPerson'), currency: 'CHF' })} · ${text('owners.row.properties', { count: 2 })}`));
    expect(line(await rowOf(UNSETTLED_ID))).toBe(plain(`${text('owners.row.kindNoCurrency', { kind: text('ownerProfile.options.entityKind.LegalEntity') })} · ${text('owners.row.properties', { count: 1 })}`));
    expect(line(await rowOf('aa000000-0000-4000-8000-000000000003'))).toBe(plain(`${text('owners.row.noProfile')} · ${text('owners.row.noProperties')}`));
  });

  it('OwnersList_AProfileTheServerDidNotWrite_IsNeverToldAsNoProfile_WhileAnOwnerTheServerSaysHasNoneIs', async () => {
    const olderServerRow: PropertyOwnerSummary = { id: UNSETTLED_ID, firstName: 'Luca', lastName: 'Bianchi', ibanMasked: null };
    api.listOwners.mockResolvedValue([owner({ entityKind: null, settlementCurrency: null, propertyCount: 0 }), olderServerRow]);
    renderPage();

    const noProfile = await rowOf(SETTLED_ID);
    expect(plain(within(noProfile).getByTestId('owner-profile-line').textContent ?? '')).toBe(plain(`${text('owners.row.noProfile')} · ${text('owners.row.noProperties')}`));

    const older = await rowOf(UNSETTLED_ID);
    expect(within(older).queryByTestId('owner-profile-line')).toBeNull();
    expect(older).not.toHaveTextContent(text('owners.row.noProfile'));
    expect(older).not.toHaveTextContent(text('owners.row.noProperties'));
  });
});

describe('adding and finding owners', () => {
  it('keeps the name visible without links to unavailable financial settings', async () => {
    api.listOwners.mockResolvedValue([owner()]);
    renderPage({ fiscal: false });
    const row = await rowOf(SETTLED_ID);
    expect(row).toHaveTextContent('Marta');
    expect(within(row).queryByRole('link')).toBeNull();
  });

  it('filters unassigned owners and links directly to the agreement and invitation steps', async () => {
    api.listOwners.mockResolvedValue([owner({ propertyCount: 1 }), owner({ id: UNSETTLED_ID, propertyCount: 0 })]);
    renderPage({ onboarding: true });
    fireEvent.click(await screen.findByTestId('owners-filter-unassigned'));
    const row = screen.getByTestId('owner-row');
    expect(row).toHaveAttribute('data-owner', UNSETTLED_ID);
    expect(row.querySelector('a[href$="?tab=mandate"]')).not.toBeNull();
    expect(screen.getByRole('link', { name: text('financeFlow.invites') })).toHaveAttribute('href', OWNER_ONBOARDING_PATH + '#phase-portal');
  });

  it('OwnersList_WithTheOwnerStepOfTheOnboarding_OffersToAddOwnersThere', async () => {
    api.listOwners.mockResolvedValue([owner()]);
    renderPage({ onboarding: true });

    await rowOf(SETTLED_ID);
    expect(screen.getByRole('link', { name: text('owners.add') })).toHaveAttribute('href', OWNER_ONBOARDING_PATH);
  });

  it.each([
    ['the onboarding is off', false, true],
    ['the user cannot open Affitti brevi', true, false],
  ])('OwnersList_WhenTheOwnerStepCannotBeOpened_(%s)_OffersNoWayToAPageThatDoesNotOpen', async (_case, onboarding, canReadShortRent) => {
    if (!canReadShortRent) permissions.clear();
    api.listOwners.mockResolvedValue([owner()]);
    renderPage({ onboarding });

    await rowOf(SETTLED_ID);
    expect(screen.queryByRole('link', { name: text('owners.add') })).toBeNull();
  });

  it('OwnersList_Search_HasItsOwnLabelAndNarrowsTheRowsByName', async () => {
    api.listOwners.mockResolvedValue([owner(), owner({ id: UNSETTLED_ID, firstName: 'Luca', lastName: 'Bianchi' })]);
    renderPage();

    await rowOf(SETTLED_ID);
    const search = screen.getByRole('searchbox', { name: text('owners.list.search') });
    expect(search).toHaveAttribute('placeholder', text('owners.list.searchPlaceholder'));
    fireEvent.change(search, { target: { value: 'bianchi' } });
    await waitFor(() => expect(screen.getAllByTestId('owner-row')).toHaveLength(1));
    expect(screen.getByTestId('owner-row')).toHaveAttribute('data-owner', UNSETTLED_ID);
  });
});

describe('the properties and shares of each owner', () => {
  const shares = [
    { propertyId: 'pp000000-0000-4000-8000-000000000001', shortCode: 'VUL', propertyName: 'Villa Ulivo', sharePercent: 100 },
    { propertyId: 'pp000000-0000-4000-8000-000000000002', shortCode: 'CAR', propertyName: 'Casa Rosa', sharePercent: 50 },
  ];

  it('OwnersList_WithAgencyTierAndTheShares_ShowsCodesAndSharesInTheirColumn', async () => {
    api.listOwners.mockResolvedValue([owner({ properties: shares }), owner({ id: UNSETTLED_ID, propertyCount: 0, properties: [] })]);
    renderPage({ agencyTier: true });

    const row = await rowOf(SETTLED_ID);
    expect(plain(within(row).getByTestId('owner-shares').textContent ?? '')).toContain('VUL 100% · CAR 50%');
    expect(within(row).getByTestId('owner-profile-line').textContent).not.toContain(text('owners.row.properties', { count: 2 }));
    expect(within(await rowOf(UNSETTLED_ID)).getByTestId('owner-shares')).toHaveTextContent(text('owners.row.noProperties'));
    expect(screen.getByTestId('owners-columns')).toHaveTextContent(text('owners.columns.shares'));
  });

  it('OwnersList_WithoutTheFlagOrTheField_KeepsTheCount', async () => {
    api.listOwners.mockResolvedValue([owner({ properties: shares })]);
    renderPage();

    const row = await rowOf(SETTLED_ID);
    expect(within(row).queryByTestId('owner-shares')).toBeNull();
    expect(within(row).getByTestId('owner-profile-line')).toHaveTextContent(text('owners.row.properties', { count: 2 }));
  });
});
