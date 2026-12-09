import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from '@/lib/axios';
import { reportsApi } from '../reports.api';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn() } }));

const PERIOD = { from: '2026-10-01', to: '2026-10-31' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('reportsApi.getByOwner (NF-96)', () => {
  it('getByOwner_Forbidden_ResolvesNullInsteadOfThrowing', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ status: 403, data: {} });

    await expect(reportsApi.getByOwner(PERIOD)).resolves.toBeNull();

    const config = vi.mocked(axios.get).mock.calls[0][1];
    expect(config?.validateStatus?.(403)).toBe(true);
    expect(config?.validateStatus?.(200)).toBe(true);
    expect(config?.validateStatus?.(401)).toBe(false);
    expect(config?.validateStatus?.(404)).toBe(false);
    expect(config?.validateStatus?.(500)).toBe(false);
  });

  it('getByOwner_Report_IsReturnedAsTheServerSentIt', async () => {
    const report = { title: 'Prestazioni per proprietario', rows: [], total: { revenue: 0 } };
    vi.mocked(axios.get).mockResolvedValueOnce({ status: 200, data: report });

    await expect(reportsApi.getByOwner(PERIOD)).resolves.toBe(report);
    expect(axios.get).toHaveBeenCalledWith('/reports/by-owner', expect.objectContaining({ params: PERIOD }));
  });
});

describe('reportsApi currency', () => {
  it('asks the performance, trend, by-owner and CSV reports in the chosen currency', async () => {
    vi.mocked(axios.get).mockResolvedValue({ status: 200, data: { title: 'r' } });

    await reportsApi.getPerformance({ ...PERIOD, groupBy: 'none', compare: false, currency: 'CHF' });
    await reportsApi.getTrend({ ...PERIOD, groupBy: 'none', compare: false, currency: 'CHF', bucket: 'auto' });
    await reportsApi.getByOwner(PERIOD, { currency: 'CHF' });
    await reportsApi.downloadCsv('revenue-by-property', PERIOD, { currency: 'CHF' });

    for (const [, config] of vi.mocked(axios.get).mock.calls) {
      expect(config?.params).toMatchObject({ currency: 'CHF' });
    }
  });

  it('leaves the currency to the server when none was chosen', async () => {
    vi.mocked(axios.get).mockResolvedValue({ status: 200, data: { title: 'r' } });

    await reportsApi.getPerformance({ ...PERIOD, groupBy: 'none', compare: false });
    await reportsApi.downloadCsv('bookings-by-channel', PERIOD);

    for (const [, config] of vi.mocked(axios.get).mock.calls) {
      expect(config?.params).not.toHaveProperty('currency');
    }
  });
});
