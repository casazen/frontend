import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { InterventionsSections, TrustedSuppliersLine } from '../interventions-sections';

const workspace = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (context: string, permission: string) => workspace.permissions.has(`${context}:${permission}`) }),
}));
vi.mock('@/queries/trustedSuppliers', () => ({
  useTrustedSuppliers: (enabled: boolean) => ({ data: enabled ? [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }, { id: 's5' }] : undefined }),
}));

function renderWith(unifiedNavigation: boolean) {
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation }, isLoading: false }}>
      <MemoryRouter initialEntries={['/app/short-rent/interventions']}>
        <InterventionsSections />
        <TrustedSuppliersLine />
      </MemoryRouter>
    </FeatureFlagsContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('Interventions sections', () => {
  it('shows Interventi and Trova un fornitore, and the trusted suppliers with Configura for the agency admin', () => {
    workspace.permissions = new Set(['short-rent:booking.read', 'account:org.settings.manage']);
    renderWith(true);
    const nav = within(screen.getByRole('navigation', { name: 'Sezioni di Interventi' }));
    expect(nav.getByRole('link', { name: 'Interventi' })).toHaveAttribute('aria-current', 'page');
    expect(nav.getByRole('link', { name: 'Trova un fornitore' })).toHaveAttribute('href', '/app/short-rent/marketplace/search');
    const line = within(screen.getByTestId('interventions-trusted-suppliers'));
    expect(line.getByText('5 fornitori fidati')).toBeInTheDocument();
    expect(line.getByRole('link', { name: 'Configura' })).toHaveAttribute('href', '/app/settings/operations/suppliers');
  });

  it('shows nothing new without the flag, and no Configura for a collaborator', () => {
    workspace.permissions = new Set(['short-rent:booking.read']);
    renderWith(false);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    cleanup();
    renderWith(true);
    expect(screen.queryByTestId('interventions-trusted-suppliers')).not.toBeInTheDocument();
  });
});
