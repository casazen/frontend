import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/lib/axios';
import type { OwnerChargeCommand, PropertySettlementSettings, SettlementCompanyCommand } from '@/types';
import { ownerAccountingApi } from '../owner-accounting.api';
import { ownerSettlementApi } from '../owner-settlement.api';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(axios.get);
const post = vi.mocked(axios.post);
const put = vi.mocked(axios.put);
const del = vi.mocked(axios.delete);

const PROPERTY = '22222222-2222-4222-8222-222222222222';
const COMPANY = '33333333-3333-4333-8333-333333333333';
const OWNER = '44444444-4444-4444-8444-444444444444';
const PAYOUT = '55555555-5555-4555-8555-555555555555';

const SETTINGS: PropertySettlementSettings = {
  rules: [],
  revenueItems: [],
  percentCharges: [],
  channelCommissions: [{ id: null, channel: 'BookingCom', percent: 15, validFrom: '2026-01-01', validTo: null }],
};

const COMMAND: SettlementCompanyCommand = {
  legalName: 'Società Demo Srl',
  countryCode: 'IT',
  documentRegime: 'VatOrdinary',
  vatNumber: '00000000000',
  fiscalCode: null,
  swissVatNumber: null,
  vatRegistered: true,
  addressStreet: 'Via Esempio',
  addressCivic: '1',
  postalCode: '00100',
  city: 'Roma',
  province: 'RM',
  fatturaPaRegimeCode: 'RF01',
  issuerSdiRecipientCode: null,
  issuerPec: 'demo@example.com',
  iban: null,
  bic: 'DEMOITMM',
  ownerInvoiceSeries: 'QI',
  ownerInvoiceNumberDigits: 9,
  ownerInvoiceSeriesPlacement: 'Suffix',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('the owner settlement API', () => {
  it('PropertySettings_ReadAndSaveTheWholeObjectOfTheProperty', async () => {
    get.mockResolvedValueOnce({ data: SETTINGS });
    put.mockResolvedValueOnce({ data: SETTINGS });

    await expect(ownerSettlementApi.getPropertySettings(PROPERTY)).resolves.toEqual(SETTINGS);
    await ownerSettlementApi.savePropertySettings(PROPERTY, SETTINGS);

    expect(get.mock.calls[0]![0]).toBe(`/owner-accounting/settlement/properties/${PROPERTY}`);
    expect(put).toHaveBeenCalledWith(`/owner-accounting/settlement/properties/${PROPERTY}`, SETTINGS, undefined);
  });

  it('Companies_ListCreateUpdateAndDeleteOnTheirPaths', async () => {
    get.mockResolvedValueOnce({ data: [] });
    post.mockResolvedValueOnce({ data: { id: COMPANY } });
    put.mockResolvedValueOnce({ data: { id: COMPANY } });
    del.mockResolvedValueOnce({ data: undefined });

    await ownerSettlementApi.listCompanies();
    await ownerSettlementApi.createCompany(COMMAND);
    await ownerSettlementApi.updateCompany(COMPANY, COMMAND);
    await ownerSettlementApi.deleteCompany(COMPANY);

    expect(get.mock.calls[0]![0]).toBe('/owner-accounting/companies');
    expect(post).toHaveBeenCalledWith('/owner-accounting/companies', COMMAND, undefined);
    expect(put).toHaveBeenCalledWith(`/owner-accounting/companies/${COMPANY}`, COMMAND, undefined);
    expect(del.mock.calls[0]![0]).toBe(`/owner-accounting/companies/${COMPANY}`);
  });

  it('UploadLogo_SendsTheFileAsTheMultipartFieldFile', async () => {
    post.mockResolvedValueOnce({ data: { id: COMPANY, logoUrl: 'https://cdn.example.com/logo.png' } });
    const file = new File(['png'], 'logo.png', { type: 'image/png' });

    await ownerSettlementApi.uploadLogo(COMPANY, file);

    const [url, body, config] = post.mock.calls[0]!;
    expect(url).toBe(`/owner-accounting/companies/${COMPANY}/logo`);
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(file);
    expect(config?.headers).toEqual({ 'Content-Type': 'multipart/form-data' });
  });

  it('Counters_ReadTheYearAndSetTheNextNumbers', async () => {
    get.mockResolvedValueOnce({ data: { companyId: COMPANY, year: 2026, slipLastNumber: 2027, ownerInvoiceSeries: '2026', ownerInvoiceLastNumber: 7507 } });
    put.mockResolvedValueOnce({ data: {} });

    await ownerSettlementApi.getCounters(COMPANY, 2026);
    await ownerSettlementApi.setCounters(COMPANY, { year: 2026, slipNextNumber: 2028, ownerInvoiceNextNumber: 7508 });

    expect(get.mock.calls[0]![0]).toBe(`/owner-accounting/companies/${COMPANY}/counters`);
    expect(get.mock.calls[0]![1]?.params).toEqual({ year: 2026 });
    expect(put).toHaveBeenCalledWith(`/owner-accounting/companies/${COMPANY}/counters`, { year: 2026, slipNextNumber: 2028, ownerInvoiceNextNumber: 7508 }, undefined);
  });

  it('OwnerCompanies_NullIsTheOrganization', async () => {
    get.mockResolvedValueOnce({ data: { slipCompanyId: null, invoiceCompanyId: null } });
    put.mockResolvedValueOnce({ data: { slipCompanyId: COMPANY, invoiceCompanyId: null } });

    await ownerSettlementApi.getOwnerCompanies(OWNER);
    await ownerSettlementApi.setOwnerCompanies(OWNER, { slipCompanyId: COMPANY, invoiceCompanyId: null });

    expect(get.mock.calls[0]![0]).toBe(`/owner-accounting/owners/${OWNER}/companies`);
    expect(put).toHaveBeenCalledWith(`/owner-accounting/owners/${OWNER}/companies`, { slipCompanyId: COMPANY, invoiceCompanyId: null }, undefined);
  });

  it('DownloadPayoutSlip_AsksTheFileInTheLanguageOfTheApp', async () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    get.mockResolvedValue({ data: blob, headers: { 'content-disposition': 'attachment; filename="distinta-2028.pdf"' } });

    await expect(ownerSettlementApi.downloadPayoutSlip(PAYOUT, 'en-GB')).resolves.toEqual({ blob, contentDisposition: 'attachment; filename="distinta-2028.pdf"' });
    await ownerSettlementApi.downloadPayoutSlip(PAYOUT, 'it');

    expect(get.mock.calls[0]![0]).toBe(`/owner-accounting/payouts/${PAYOUT}/slip`);
    expect(get.mock.calls[0]![1]).toMatchObject({ params: { lang: 'en' }, responseType: 'blob' });
    expect(get.mock.calls[1]![1]?.params).toBeUndefined();
  });

  it('Charges_SendTheVatOfAFixedRevenue', async () => {
    const command: OwnerChargeCommand = {
      propertyId: PROPERTY,
      kind: 'Charge',
      recurrence: 'Monthly',
      description: 'Ricavo fisso di gestione',
      amount: 50,
      currency: 'EUR',
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      vatPercent: 22,
    };
    get.mockResolvedValueOnce({ data: [] });
    post.mockResolvedValue({ data: { id: 'c-1' } });

    await ownerAccountingApi.listCharges(PROPERTY);
    await ownerAccountingApi.createCharge(command);
    await ownerAccountingApi.approveCharge('c-1');
    await ownerAccountingApi.cancelCharge('c-1');

    expect(get.mock.calls[0]![0]).toBe('/owner-accounting/charges');
    expect(get.mock.calls[0]![1]?.params).toEqual({ propertyId: PROPERTY });
    expect(post.mock.calls[0]).toEqual(['/owner-accounting/charges', command, undefined]);
    expect(post.mock.calls[1]![0]).toBe('/owner-accounting/charges/c-1/approve');
    expect(post.mock.calls[2]![0]).toBe('/owner-accounting/charges/c-1/cancel');
  });
});
