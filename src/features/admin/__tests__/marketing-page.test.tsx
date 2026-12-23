import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { AdminSeoApi } from '@/api/admin-seo.api';
import { AdminApi } from '@/api/admin.api';
import { MarketingPage } from '../marketing-page';

vi.mock('@/api/admin-seo.api', () => ({
  AdminSeoApi: {
    getTopComuni: vi.fn(),
  },
}));

vi.mock('@/api/admin.api', () => ({
  AdminApi: {
    getSignupAttributions: vi.fn(),
  },
}));

vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, description }: { title: string; description?: string }) =>
    createElement('div', null, createElement('h1', null, title), description ? createElement('p', null, description) : null),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MarketingPage)));
}

describe('MarketingPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(AdminApi.getSignupAttributions).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    await i18n.changeLanguage('it');
  });

  it('render_Default_ShowsPageHeader', () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({ items: [], days: 30, retentionDays: 90 });

    renderPage();

    expect(screen.getByRole('heading', { name: i18n.t('admin.marketing.title') })).toBeInTheDocument();
  });

  it('render_Default_ShowsScopeNotice', () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({ items: [], days: 30, retentionDays: 90 });

    renderPage();

    expect(screen.getByTestId('marketing-scope-notice')).toBeInTheDocument();
    expect(screen.getByText(i18n.t('admin.marketing.scopeNotice'))).toBeInTheDocument();
  });

  it('render_Attributions_ShowsTheSignupsOfTheLastDaysFromTheApi', async () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({ items: [], days: 30, retentionDays: 90 });
    vi.mocked(AdminApi.getSignupAttributions).mockResolvedValue({
      items: [{
        orgId: 'org-1', recordedAt: '2026-12-18T10:00:00Z', utmSource: 'newsletter', utmMedium: 'email', utmCampaign: 'volantino-test',
        utmTerm: null, utmContent: null, comuneCode: '058091', comuneName: 'Comune Test', landingPath: '/', referrerHost: null,
      }],
      totalCount: 1, page: 1, pageSize: 20,
    });

    renderPage();

    expect(await screen.findByRole('cell', { name: 'volantino-test' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Comune Test' })).toBeInTheDocument();
    expect(AdminApi.getSignupAttributions).toHaveBeenCalledWith(30, 1, 20);
    expect(screen.queryByText(/\/api\/admin\/attributions/)).not.toBeInTheDocument();
  });

  it('render_NoAttributions_SaysSo', async () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({ items: [], days: 30, retentionDays: 90 });

    renderPage();

    expect(await screen.findByText(i18n.t('admin.marketing.attributions.empty', { days: 30 }))).toBeInTheDocument();
  });

  it('render_TopComuniData_ShowsTopComuniWidget', async () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({
      items: [{ comuneCode: '058091', comuneName: 'Roma', ctaClicks: 42, signupStarts: 10, signups: 5 }],
      days: 30,
      retentionDays: 90,
    });

    renderPage();

    expect(await screen.findByTestId('seo-top-comuni-widget')).toBeInTheDocument();
    expect(await screen.findByText('Roma')).toBeInTheDocument();
  });
});
