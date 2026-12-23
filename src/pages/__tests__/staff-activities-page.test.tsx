import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { StaffActivitiesPage } from '../StaffActivitiesPage';

vi.mock('@/components/finance/agency-finance-gate', () => ({ AgencyFinanceGate: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/activities/ActivityCard', () => ({ ActivityCard: () => null }));
vi.mock('@/queries/internalActivities', () => ({
  useMyActivities: () => ({ data: [{ id: 'a1', propertyId: 'p-vul', status: 'Pending' }, { id: 'a2', propertyId: 'p-gone', status: 'Pending' }], isLoading: false, isError: false }),
}));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p-vul', name: 'Villa Ulivo', shortCode: 'VUL' }] }) }));

describe('StaffActivitiesPage', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('StaffActivitiesPage_PropertyFilter_NamesThePropertyByCodeAndName', () => {
    render(
      <MemoryRouter>
        <StaffActivitiesPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Attività' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filtri' }));
    const options = within(screen.getByTestId('property-filter-select')).getAllByRole('option').map((option) => option.textContent);
    expect(options).toContain('VUL Villa Ulivo');
    expect(options).toContain('Immobile non disponibile');
  });
});
