import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { AdminApi } from '@/api/admin.api';
import { AdminSdiUsagePage } from '../admin-sdi-usage-page';

vi.mock('@/api/admin.api', () => ({ AdminApi: { getSdiUsage: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(AdminSdiUsagePage)));
}

beforeEach(async () => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  // 2026-12-31 23:30 UTC is already January in Rome.
  vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
  await i18n.changeLanguage('it');
  vi.mocked(AdminApi.getSdiUsage).mockResolvedValue({
    year: 2027,
    month: 1,
    attempts: 3,
    accepted: 2,
    organizations: [
      { orgId: 'o1', orgName: 'TEST Agenzia', channel: 'CasaZen', attempts: 3, accepted: 2, refused: 1,
        quota: { period: '2027-01-01', sent: 2, received: 5, remaining: 43, topUpCredits: 0, included: 50, excess: 0, topUpCents: 1290, topUpSize: 50, includesVat: false, canTopUp: false, active: true, priceMonthly: 16.9 } },
      { orgId: 'o2', orgName: 'TEST Host', channel: 'CasaZen', attempts: 0, accepted: 0, refused: 0 },
    ],
  });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('«Consumi SDI» of the staff console (decision of 2026-12-04)', () => {
  it('AdminSdiUsage_OpensOnTheMonthOfRome_WithTheFilesOfEachOrganization', async () => {
    renderPage();

    const rows = await screen.findAllByTestId('sdi-usage-row');
    expect(AdminApi.getSdiUsage).toHaveBeenCalledWith(2027, 1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('43 fatture disponibili');
    expect(rows[0]).toHaveTextContent('2 emesse · 5 ricevute');
    expect(within(rows[0]).queryByRole('button')).toBeNull();
    expect(within(rows[0]).getByText('TEST Agenzia')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent(i18n.t('admin.sdiUsage.channel.CasaZen'));
    expect(screen.getByTestId('sdi-usage-total')).toHaveTextContent(i18n.t('admin.sdiUsage.total', { attempts: 3, accepted: 2 }));
    expect(screen.getByTestId('sdi-usage-next')).toBeDisabled();
  });

  it('AdminSdiUsage_Rows_ShowTheInitialsOfTheOrganizationAndAPictureNextToTheChannel', async () => {
    vi.mocked(AdminApi.getSdiUsage).mockResolvedValue({
      year: 2027,
      month: 1,
      attempts: 1,
      accepted: 1,
      organizations: [
        { orgId: 'o1', orgName: 'TEST Agenzia', channel: 'CasaZen', attempts: 1, accepted: 1, refused: 0 },
        { orgId: 'o2', orgName: 'TEST Host', channel: 'Own', attempts: 0, accepted: 0, refused: 0 },
        { orgId: 'o3', orgName: 'TEST Altro', channel: 'Other', attempts: 0, accepted: 0, refused: 0 },
      ],
    });
    renderPage();

    const rows = await screen.findAllByTestId('sdi-usage-row');
    expect(rows[0].querySelector('[data-monogram]')).toHaveTextContent('TA');
    const casaZen = rows[0].querySelector('[data-sdi-channel="CasaZen"]');
    expect(casaZen).toHaveTextContent(i18n.t('admin.sdiUsage.channel.CasaZen'));
    expect(casaZen?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    const own = rows[1].querySelector('[data-sdi-channel="Own"]');
    expect(own).toHaveTextContent(i18n.t('admin.sdiUsage.channel.Own'));
    expect(own?.querySelector('svg')).not.toBeNull();
    expect(rows[2]).toHaveTextContent('Other');
    expect(rows[2].querySelector('[data-sdi-channel]')).toBeNull();
  });

  it('AdminSdiUsage_GoesBackAMonth_AcrossTheYear', async () => {
    renderPage();
    await screen.findAllByTestId('sdi-usage-row');

    fireEvent.click(screen.getByTestId('sdi-usage-previous'));

    await waitFor(() => expect(AdminApi.getSdiUsage).toHaveBeenLastCalledWith(2026, 12));
    expect(screen.getByTestId('sdi-usage-next')).toBeEnabled();
  });
});
