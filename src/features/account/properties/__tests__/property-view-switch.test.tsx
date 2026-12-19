import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { PropertyViewSwitch } from '../property-view-switch';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: vi.fn() }));

import { useWorkspace } from '@/hooks/use-workspace';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

function arrange({ unified = true, areas = ['short-rent', 'account'] }: { unified?: boolean; areas?: string[] } = {}) {
  vi.mocked(useFeatureFlags).mockReturnValue({ flags: { unifiedNavigation: unified } } as unknown as ReturnType<typeof useFeatureFlags>);
  vi.mocked(useWorkspace).mockReturnValue({
    contexts: areas.map((contextKey) => ({ contextKey, roleKey: 'x', permissions: [], displayName: contextKey, defaultRoute: `/app/${contextKey}` })),
    hasPermission: () => true,
  } as unknown as ReturnType<typeof useWorkspace>);
  return render(
    <MemoryRouter>
      <PropertyViewSwitch current="access" />
    </MemoryRouter>,
  );
}

describe('PropertyViewSwitch', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('PropertyViewSwitch_BothViewsReachable_LinksTheListAndMarksTheOpenView', () => {
    arrange();

    expect(screen.getByRole('link', { name: 'Elenco' })).toHaveAttribute('href', '/app/short-rent/properties');
    expect(screen.getByRole('link', { name: 'Responsabili e accessi' })).toHaveAttribute('aria-current', 'page');
  });

  it('PropertyViewSwitch_WithoutTheAdministration_IsNotThere', () => {
    arrange({ areas: ['short-rent'] });
    expect(screen.queryByTestId('property-view-switch')).not.toBeInTheDocument();
  });

  it('PropertyViewSwitch_WithoutTheUnifiedNavigation_IsNotThere', () => {
    arrange({ unified: false });
    expect(screen.queryByTestId('property-view-switch')).not.toBeInTheDocument();
  });
});
