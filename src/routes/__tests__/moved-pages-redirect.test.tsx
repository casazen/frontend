import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ContextBootstrapDto } from '@/api/contexts';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { movedPagePath, shortRentPathOf } from '@/config/unified-navigation';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { MovedPagesRedirect } from '../moved-pages-redirect';

const context = (contextKey: ContextBootstrapDto['contextKey']): ContextBootstrapDto => ({
  contextKey,
  displayName: contextKey,
  roleKey: 'agency_admin',
  permissions: [],
  defaultRoute: `/app/${contextKey}`,
});

function workspaceOf(contexts: ContextBootstrapDto[]): WorkspaceContextValue {
  return {
    contexts,
    activeContext: contexts[0]?.contextKey ?? null,
    isReady: true,
    setActiveContext: () => undefined,
    hasPermission: () => true,
    getDefaultRoute: () => '/app',
  };
}

function CurrentAddress() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="address">{`${pathname}${search}${hash}`}</p>;
}

function renderAt(entry: string, { unified, contexts }: { unified: boolean; contexts: ContextBootstrapDto[] }) {
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation: unified }, isLoading: false }}>
      <WorkspaceContext.Provider value={workspaceOf(contexts)}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/app/account/*" element={<MovedPagesRedirect><CurrentAddress /></MovedPagesRedirect>} />
            <Route path="/app/short-rent/*" element={<CurrentAddress />} />
          </Routes>
        </MemoryRouter>
      </WorkspaceContext.Provider>
    </FeatureFlagsContext.Provider>,
  );
}

const agency = [context('short-rent'), context('account')];

describe('the pages that moved from Amministrazione to Affitti brevi', () => {
  afterEach(() => {
    cleanup();
  });

  it.each([
    ['/app/account/owners', '/app/short-rent/owners'],
    ['/app/account/owners/o1/financial', '/app/short-rent/owners/o1/financial'],
    ['/app/account/owner-close?month=2026-11#close-o1', '/app/short-rent/monthly-close?month=2026-11#close-o1'],
    ['/app/account/owner-close/versions/v1', '/app/short-rent/monthly-close/versions/v1'],
    ['/app/account/statements/s1', '/app/short-rent/statements/s1'],
    ['/app/account/invoices?status=draft', '/app/short-rent/invoices?status=draft'],
  ])('leads %s to %s, query and fragment kept', (from, to) => {
    renderAt(from, { unified: true, contexts: agency });

    expect(screen.getByTestId('address')).toHaveTextContent(to);
  });

  it.each(['/app/account/people', '/app/account/owner-settlement', '/app/account/ownersx'])('leaves %s in Amministrazione', (path) => {
    renderAt(path, { unified: true, contexts: agency });

    expect(screen.getByTestId('address')).toHaveTextContent(path);
  });

  it('leaves the pages in Amministrazione while the flag is off, and for who does not work in Affitti brevi', () => {
    renderAt('/app/account/owners', { unified: false, contexts: agency });
    expect(screen.getByTestId('address')).toHaveTextContent('/app/account/owners');
    cleanup();

    renderAt('/app/account/owners', { unified: true, contexts: [context('account')] });
    expect(screen.getByTestId('address')).toHaveTextContent('/app/account/owners');
  });

  it('maps an address only when the pages moved for the user', () => {
    expect(shortRentPathOf('/app/short-rent/owners')).toBeNull();
    expect(movedPagePath('/app/account/owner-close', false)).toBe('/app/account/owner-close');
    expect(movedPagePath('/app/account/owner-close', true)).toBe('/app/short-rent/monthly-close');
    expect(movedPagePath('/app/account/people', true)).toBe('/app/account/people');
  });
});
