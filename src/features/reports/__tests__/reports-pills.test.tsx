import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { ReportsPills } from '../reports-pills';

vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: vi.fn() }));

import { useFeatureFlags } from '@/hooks/use-feature-flags';

function renderAt(path: string, unifiedNavigation = true) {
  vi.mocked(useFeatureFlags).mockReturnValue({ flags: { unifiedNavigation } } as unknown as ReturnType<typeof useFeatureFlags>);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ReportsPills />
    </MemoryRouter>,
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

  it('ReportsPills_WithoutTheUnifiedNavigation_AreNotThere', () => {
    renderAt('/app/short-rent/reports', false);
    expect(screen.queryByTestId('reports-pills')).not.toBeInTheDocument();
  });
});
