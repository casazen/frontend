import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import type { OwnerPayout, PropertySettlementSettings, SettlementRule } from '@/types';
import { PayoutSlip } from '@/features/owner-accounting/components/payout-slip';
import { policySheet } from '../policy-sheet';
import { draftOf, settingsOf } from '../settlement-model';
import { PropertySettlementPage } from '../property-settlement-page';
// Load the lazy tab during test collection so its initial transform does not consume the interaction timeout.
import '../simulator/settlement-studio';

const settlementApi = vi.hoisted(() => ({ get: vi.fn(), preview: vi.fn(), save: vi.fn(), slip: vi.fn() }));
vi.mock('@/api/owner-settlement.api', () => ({
  ownerSettlementApi: { getPropertySettings: settlementApi.get, previewProperty: settlementApi.preview, savePropertySettings: settlementApi.save, downloadPayoutSlip: settlementApi.slip },
}));
const accountingApi = vi.hoisted(() => ({ listCharges: vi.fn() }));
vi.mock('@/api/owner-accounting.api', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/api/owner-accounting.api')>();
  return { ...original, ownerAccountingApi: { ...original.ownerAccountingApi, listCharges: accountingApi.listCharges } };
});
const propertiesApi = vi.hoisted(() => ({ getAll: vi.fn() }));
vi.mock('@/api/properties.api', () => ({ propertiesApi }));
const flags = vi.hoisted(() => ({ value: { ownerSettlementRules: true } as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value }) }));
vi.mock('@/lib/file-download', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/file-download')>()), saveBlobAs: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [{ contextKey: 'account', roleKey: 'org_owner' }] }) }));
vi.mock('@/hooks/use-agency-plan', () => ({ useAgencyPlan: () => ({ isAgency: true, isLoading: false, failed: false, retry: vi.fn() }) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

vi.setConfig({ testTimeout: 30_000 });

const text = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);

const PROPERTY = 'p-demo';

const RULE: SettlementRule = {
  id: 'rule-1',
  channels: ['Airbnb', 'BookingCom'],
  validFrom: '2026-01-01',
  validTo: null,
  dateReference: 'Departure',
  managerPercent: 20,
  percentBase: 'StayOnly',
  deductChannelCommission: true,
  deductVat: false,
  stayVatPercent: null,
  commissionsBorneBy: 'PropertyManager',
  withholdingOnCommissions: 'Include',
  cedolareSecca: false,
  splitFeesInReceipt: true,
  cleaningIn: 'PropertyManager',
  extrasIn: 'PropertyManager',
  touristTaxIn: 'PropertyManager',
  commissionsIn: 'PropertyManager',
  channelCommissionVatPercent: 0,
};

const SETTINGS: PropertySettlementSettings = {
  rules: [RULE],
  revenueItems: [],
  percentCharges: [],
  channelCommissions: [{ id: 'commission-old', channel: 'Airbnb', percent: 14, validFrom: '2024-01-01', validTo: '2024-12-31' }],
};

const problem = (status: number, body: Record<string, unknown>) => Object.assign(new Error('refused'), { isAxiosError: true, response: { status, data: body } });

function renderPage(view = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [`/app/account/owner-settlement?property=${PROPERTY}${view}`] }, createElement(PropertySettlementPage))),
  );
}

const field = (testId: string) => screen.getByTestId(testId);
const type = (testId: string, value: string) => fireEvent.change(field(testId), { target: { value } });

beforeEach(async () => {
  vi.resetAllMocks();
  flags.value = { ownerSettlementRules: true };
  await i18n.changeLanguage('it');
  propertiesApi.getAll.mockResolvedValue([{ id: PROPERTY, name: 'Casa Demo' }]);
  accountingApi.listCharges.mockResolvedValue([]);
  settlementApi.get.mockResolvedValue(SETTINGS);
});

afterEach(() => cleanup());

describe('the settlement of a property', () => {
  it('PropertySettlement_WithTheFlagOn_ShowsTheFourSections_AndHidesThePastRowsUntilAsked', async () => {
    renderPage();

    await screen.findByTestId('settlement-form');
    expect(settlementApi.get).toHaveBeenCalledWith(PROPERTY);
    for (const section of ['rules', 'revenueItems', 'percentCharges', 'channelCommissions']) expect(screen.getByTestId(`settlement-section-${section}`)).toBeInTheDocument();
    expect(field('settlement-rule-0-percent')).toHaveValue('20');
    expect(screen.queryByTestId('settlement-commission-0')).toBeNull();
    expect(field('settlement-hidden-channelCommissions')).toHaveTextContent(text('ownerSettlement.hiddenRows', { count: 1 }));
    expect(await screen.findByTestId('settlement-fixed-revenue')).toBeInTheDocument();

    fireEvent.click(field('settlement-hide-past'));

    expect(field('settlement-commission-0-percent')).toHaveValue('14');
  });

  it('exports localized rules including past channels and four decimals without internal keys', () => {
    const draft = draftOf(SETTINGS);
    draft.rules[0]!.managerPercent = '19,1037';
    const sheet = policySheet(settingsOf(draft), 'Casa Demo', i18n.t.bind(i18n), 'it');
    expect(sheet.rows).toContainEqual([text('ownerSettlement.fields.managerPercent'), '19,1037']);
    expect(sheet.rows).toContainEqual([text('ownerSettlement.fields.validTo'), '2024-12-31']);
    expect(JSON.stringify(sheet)).not.toMatch(/rule-1|commission-old|ownerSettlement[.]/);
  });

  it('previews a four-decimal draft by owner without saving and clears stale results', async () => {
    settlementApi.preview.mockResolvedValue({
      groups: [{ ownerId: 'owner', owner: 'Pat Bianchi', currency: 'CHF', movement: 808.96, lines: [], closed: true }],
      issues: [],
    });
    renderPage();
    await screen.findByTestId('settlement-form');
    type('settlement-rule-0-percent', '19,1037');
    type('settlement-rule-0-minNights', '7');
    type('settlement-rule-0-maximumFee', '250,50');
    type('settlement-rule-0-priority', '50');
    fireEvent.click(field('preview-month'));
    await screen.findByText(/Pat Bianchi/);
    expect(settlementApi.preview).toHaveBeenCalledWith(PROPERTY, expect.stringMatching(/^\d{4}-\d{2}$/), expect.objectContaining({
      rules: [expect.objectContaining({ managerPercent: 19.1037, priority: 50, minNights: 7, maximumFee: 250.5 })],
    }));
    expect(field('settlement-preview')).toHaveTextContent(text('ownerSettlement.preview.closed'));
    type('settlement-rule-0-maxNights', '6');
    expect(screen.queryByText(/Pat Bianchi/)).toBeNull();
    fireEvent.click(field('preview-month'));
    expect(settlementApi.preview).toHaveBeenCalledTimes(1);
    expect(screen.getByText(text('ownerSettlement.advanced.rangeError'))).toBeInTheDocument();
    fireEvent.click(field('settlement-save'));
    expect(settlementApi.save).not.toHaveBeenCalled();
  });

  it('appends a reusable section as new rows with routing disabled and supports undo', async () => {
    propertiesApi.getAll.mockResolvedValue([{ id: PROPERTY, name: 'Casa Demo' }, { id: 'b', name: 'Casa B' }]);
    settlementApi.get.mockImplementation((id: string) => Promise.resolve(id === PROPERTY ? SETTINGS :
      { ...SETTINGS, rules: [{ ...RULE, managerPercent: 30, applyDocumentRouting: true, priority: 5 }] }));
    settlementApi.preview.mockResolvedValue({ groups: [], issues: [] });
    renderPage();
    await screen.findByTestId('settlement-form');
    type('template-property', 'b');
    await waitFor(() => expect(field('copy-section')).toBeEnabled());
    fireEvent.click(field('copy-section'));
    expect(field('settlement-rule-1-percent')).toHaveValue('30');
    fireEvent.click(field('preview-month'));
    await waitFor(() => expect(settlementApi.preview).toHaveBeenCalled());
    expect(settlementApi.preview.mock.calls[0]![2].rules[1]).toMatchObject({ id: null, priority: 5, applyDocumentRouting: false });
    fireEvent.click(field('undo-copy'));
    expect(screen.queryByTestId('settlement-rule-1')).toBeNull();
    expect(field('settlement-rule-0-percent')).toHaveValue('20');
    expect(settlementApi.save).not.toHaveBeenCalled();
  });

  it('preserves the selected property, unsaved rule and simulated amounts across workspace tabs', async () => {
    renderPage('&view=simulator');
    const model = await screen.findByLabelText(text('settlementStudio.model'), {}, { timeout: 5000 });
    fireEvent.change(model, { target: { value: '1' } });
    const propertyTab = screen.getByRole('tab', { name: text('settlementStudio.propertyTab') });
    const studioTab = screen.getByRole('tab', { name: text('settlementStudio.studioTab') });

    fireEvent.click(propertyTab);
    await screen.findByTestId('settlement-form');
    type('settlement-rule-0-percent', '25');
    expect(field('settlement-property')).toHaveValue(PROPERTY);
    expect(model).not.toBeVisible();

    fireEvent.click(studioTab);
    expect(studioTab).toHaveAttribute('aria-selected', 'true');
    expect(model).toBeVisible();
    expect(model).toHaveValue('1');
    expect(field('settlement-rule-0-percent')).not.toBeVisible();
    fireEvent.click(propertyTab);
    expect(field('settlement-rule-0-percent')).toHaveValue('25');
    expect(settlementApi.save).not.toHaveBeenCalled();
  });

  it('PropertySettlement_ANewRuleWithoutThePercent_IsShownAsAnError_AndNothingIsSent', async () => {
    renderPage();

    await screen.findByTestId('settlement-form');
    fireEvent.click(field('settlement-add-rules'));
    fireEvent.click(field('settlement-save'));

    expect(await screen.findByTestId('settlement-error')).toHaveTextContent(text('ownerSettlement.errors.fixFields'));
    expect(within(field('settlement-rule-1')).getByText(text('ownerSettlement.errors.percent'))).toBeInTheDocument();
    expect(settlementApi.save).not.toHaveBeenCalled();
  });

  it('PropertySettlement_Save_SendsTheWholeObject_WithNewRowsWithoutId_AndTheNumbersParsed', async () => {
    settlementApi.save.mockImplementation((_id: string, settings: PropertySettlementSettings) => Promise.resolve(settings));
    renderPage();

    await screen.findByTestId('settlement-form');
    fireEvent.click(field('settlement-add-percentCharges'));
    type('settlement-charge-0-description', '  Commissione carta  ');
    type('settlement-charge-0-percent', '1,5');
    type('settlement-charge-0-vat', '22');
    fireEvent.click(field('settlement-save'));

    await waitFor(() => expect(settlementApi.save).toHaveBeenCalledTimes(1));
    const [propertyId, sent] = settlementApi.save.mock.calls[0]! as [string, PropertySettlementSettings];
    expect(propertyId).toBe(PROPERTY);
    expect(sent.rules).toEqual([{ ...RULE, priority: 0, minNights: null, maxNights: null, minimumFee: null, maximumFee: null, applyDocumentRouting: false }]);
    expect(sent.channelCommissions).toEqual(SETTINGS.channelCommissions);
    expect(sent.revenueItems).toEqual([]);
    expect(sent.percentCharges).toHaveLength(1);
    expect(sent.percentCharges[0]).toMatchObject({
      id: null,
      description: 'Commissione carta',
      percent: 1.5,
      vatPercent: 22,
      onStay: true,
      onCommissions: true,
      onCleaning: false,
      amountPerBooking: null,
      account: null,
      validTo: null,
    });
    expect(sent.percentCharges[0]).not.toHaveProperty('key');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(text('ownerSettlement.saved')));
    expect(screen.queryByTestId('settlement-error')).toBeNull();
  });

  it('PropertySettlement_ARefusalOfTheServer_NamesTheSectionOfTheField', async () => {
    settlementApi.save.mockRejectedValue(problem(422, { code: 'validation_failed', field: 'channelCommissions[0].percent' }));
    renderPage();

    await screen.findByTestId('settlement-form');
    fireEvent.click(field('settlement-save'));

    expect(await screen.findByTestId('settlement-error')).toHaveTextContent(
      text('ownerSettlement.errors.server', { section: text('ownerSettlement.channelCommissions.title') }),
    );
  });
});

describe('the slip of a payout', () => {
  const PAYOUT = { id: 'payout-1', paidOn: '2026-11-30', slipNumber: 2028 } as OwnerPayout;

  function renderSlip() {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    return render(createElement(QueryClientProvider, { client }, createElement(PayoutSlip, { payout: PAYOUT })));
  }

  it('PayoutSlip_WithTheFlagOff_ShowsNothing', () => {
    flags.value = { ownerSettlementRules: false };
    renderSlip();

    expect(screen.queryByTestId('payout-slip')).toBeNull();
  });

  it('PayoutSlip_WithTheFlagOn_ShowsTheNumber_AndDownloadsTheFileInTheLanguageOfTheApp', async () => {
    settlementApi.slip.mockResolvedValue({ blob: new Blob(['%PDF']), contentDisposition: null });
    renderSlip();

    expect(field('payout-slip-number')).toHaveTextContent(text('ownerSettlement.slip.number', { number: 2028 }));
    fireEvent.click(field('payout-slip-download'));

    await waitFor(() => expect(settlementApi.slip).toHaveBeenCalledWith('payout-1', 'it'));
    expect(toast.error).not.toHaveBeenCalled();
  });
});
