import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { ReportsPills } from '../reports-pills';

vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: vi.fn() }));

import { useFeatureFlags } from '@/hooks/use-feature-flags';

const FULL_PLAN = ['revenue', 'fiscal', 'compliance'];

function renderAt(path: string, unifiedNavigation = true, addons: string[] = FULL_PLAN) {
  vi.mocked(useFeatureFlags).mockReturnValue({ flags: { unifiedNavigation } } as unknown as ReturnType<typeof useFeatureFlags>);
  const client = new QueryClient();
  client.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: addons });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ReportsPills />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ReportsPills', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('ReportsPills_OnAReport_ListsTheReportsAndMarksTheOpenOne', () => {
    renderAt('/app/short-rent/reports/channel-costs');

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Il mese',
      'Ricavi',
      'Incassato e da incassare',
      'Costi dei canali',
      'Report fiscali',
      'Scarica report',
    ]);
    expect(screen.getByRole('link', { name: 'Costi dei canali' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Il mese' })).toHaveAttribute('href', '/app/short-rent/reports');
    expect(screen.getByRole('link', { name: 'Ricavi' })).toHaveAttribute('href', '/app/short-rent/reports/revenue');
  });

  it('ReportsPills_OnABasePlan_OffersOnlyTheViewsThePlanIncludes', () => {
    renderAt('/app/short-rent/reports', true, ['fiscal']);

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Il mese', 'Report fiscali']);
  });

  it('ReportsPills_WithOnlyTheMonth_AreNotThere', () => {
    renderAt('/app/short-rent/reports', true, []);
    expect(screen.queryByTestId('reports-pills')).not.toBeInTheDocument();
  });

  it('ReportsPills_WithoutTheUnifiedNavigation_AreNotThere', () => {
    renderAt('/app/short-rent/reports', false);
    expect(screen.queryByTestId('reports-pills')).not.toBeInTheDocument();
  });
});
