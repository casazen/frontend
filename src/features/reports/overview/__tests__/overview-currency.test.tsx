import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { OverviewFilters } from '../overview-filters';
import { defaultOverviewState, overviewQuery } from '../overview-model';
import { PerformanceTiles } from '../performance-tiles';

const DAYS = { from: '2026-10-01', to: '2026-10-31' };
const STATE = defaultOverviewState('2026-10-09');

function renderFilters(currencies: string[] | undefined, onChange = vi.fn()) {
  render(
    <OverviewFilters
      state={STATE}
      days={DAYS}
      properties={[]}
      propertyId=""
      groupings={['all']}
      currencies={currencies}
      currency={currencies?.[0] ?? 'EUR'}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getAllByTestId('reports-overview-filters-button').at(-1)!);
  return onChange;
}

describe('currency of the activity overview', () => {
  it('offers no currency when the homes have one', () => {
    renderFilters(['CHF']);
    expect(screen.queryByTestId('reports-overview-currency')).not.toBeInTheDocument();

    renderFilters(undefined);
    expect(screen.queryByTestId('reports-overview-currency')).not.toBeInTheDocument();
  });

  it('offers the currencies of the homes when they have several, and passes the chosen one on', () => {
    const onChange = renderFilters(['CHF', 'EUR']);

    fireEvent.change(screen.getByTestId('reports-overview-currency'), { target: { value: 'EUR' } });

    expect(onChange).toHaveBeenCalledWith({ currency: 'EUR' });
  });

  it('asks the server in the chosen currency, and leaves it to the server otherwise', () => {
    expect(overviewQuery(DAYS, { compare: true, grouping: 'all', currency: 'CHF' }, '')).toMatchObject({ currency: 'CHF' });
    expect(overviewQuery(DAYS, { compare: true, grouping: 'all', currency: '' }, '')).not.toHaveProperty('currency');
  });

  it('writes the money tiles in the currency of the report', () => {
    const figures = { revenue: 4321, occupancyRate: 0.5, adr: 120, revPar: 60 };
    const deltas = { revenueDeltaPercent: null, occupancyDeltaPoints: null, adrDeltaPercent: null, revParDeltaPercent: null };
    const names = { occupancy: 'Occupazione', revenue: 'Ricavi', adr: 'ADR', revPar: 'RevPAR' };
    render(<PerformanceTiles row={{ figures, ...deltas }} currency="CHF" compared={false} names={names} label="Numeri" />);

    expect(screen.getByTestId('reports-tiles')).toHaveTextContent(/CHF/);
    expect(screen.getByTestId('reports-tiles')).not.toHaveTextContent(/€/);
  });
});
