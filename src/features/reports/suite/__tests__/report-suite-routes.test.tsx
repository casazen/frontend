import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/contexts/workspace-context';

const state = vi.hoisted(() => ({ on: true }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: { reportsSuite: state.on }, isLoading: false }) }));

import { movedToReportSuite } from '../report-suite-routes';

const Moved = movedToReportSuite('channels', () => <p>before</p>);

function Here() {
  const { pathname, search } = useLocation();
  return <p data-testid="here">{pathname + search}</p>;
}

function open(granted: boolean) {
  render(
    <WorkspaceContext.Provider value={{ hasPermission: () => granted } as never}>
      <MemoryRouter initialEntries={['/old?currency=CHF']}>
        <Routes>
          <Route path="/old" element={<Moved />} />
          <Route path="*" element={<Here />} />
        </Routes>
      </MemoryRouter>
    </WorkspaceContext.Provider>,
  );
}

describe('an address of before that is now a view of Report', () => {
  beforeEach(() => { state.on = true; });

  it('opens the view and keeps the filters', () => {
    open(true);
    expect(screen.getByTestId('here')).toHaveTextContent('/app/short-rent/reports/channels?currency=CHF');
  });

  it('stays the page of before with the flag off', () => {
    state.on = false;
    open(true);
    expect(screen.getByText('before')).toBeInTheDocument();
  });

  it('stays the page of before for who may not open the view', () => {
    open(false);
    expect(screen.getByText('before')).toBeInTheDocument();
  });
});
