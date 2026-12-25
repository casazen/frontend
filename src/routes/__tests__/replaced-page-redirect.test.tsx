import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { getManifestEntry, type RouteManifestEntry } from '@/config/route-manifest';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { AGENTS_PATH } from '@/features/agents/agents-paths';
import { ReplacedPageRedirect } from '../replaced-page-redirect';

const ROUTINES = '/app/short-rent/automations';

function Address() {
  const { pathname, search, hash, state } = useLocation();
  return <p data-testid="address">{`${pathname}${search}${hash} ${JSON.stringify(state)}`}</p>;
}

function renderAt(agentEngine: boolean) {
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, agentEngine }, isLoading: false }}>
      <MemoryRouter initialEntries={[{ pathname: ROUTINES, search: '?view=create', hash: '#top', state: { agentObjective: 'Aggiorna i tag' } }]}>
        <Routes>
          <Route path={ROUTINES} element={<ReplacedPageRedirect entry={getManifestEntry(ROUTINES) as RouteManifestEntry}><Address /></ReplacedPageRedirect>} />
          <Route path={AGENTS_PATH} element={<Address />} />
        </Routes>
      </MemoryRouter>
    </FeatureFlagsContext.Provider>,
  );
}

describe('the old address of the routines', () => {
  afterEach(cleanup);

  it('leads to «Agenti AI» with what the link asked for', () => {
    renderAt(true);
    expect(screen.getByTestId('address')).toHaveTextContent(`${AGENTS_PATH}?view=create#top {"agentObjective":"Aggiorna i tag"}`);
  });

  it('stays the page of the routines with the engine off', () => {
    renderAt(false);
    expect(screen.getByTestId('address')).toHaveTextContent(`${ROUTINES}?view=create#top`);
  });
});
