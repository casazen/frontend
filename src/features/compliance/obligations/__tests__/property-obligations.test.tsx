import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { ObligationStatus, PropertyObligations } from '@/types/obligations.types';

const answer = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock('@/features/compliance/use-compliance', () => ({ usePropertyObligations: () => ({ data: answer.rows, isLoading: false, isError: false }) }));
vi.mock('@/features/compliance/components/compliance-configure-link', () => ({ ComplianceConfigureLink: () => <a href="/settings">configure</a> }));

import { CredentialsRefusedNotice, PropertyObligationsTable } from '../property-obligations';

const status = (state: ObligationStatus['state'], more: Partial<ObligationStatus> = {}): ObligationStatus => ({ state, count: 0, reason: null, period: null, dueAt: null, ...more });
const row = (id: string, more: Partial<PropertyObligations> = {}): PropertyObligations => ({
  propertyId: id, propertyName: `Casa ${id}`, shortCode: null, city: 'Como', area: 'Italy',
  police: status('Compliant'), istat: status('NothingDue'), touristTax: status('NothingDue'), cinCode: null, cinStatus: 'Valid', ...more,
});
const show = () => render(<MemoryRouter><CredentialsRefusedNotice /><PropertyObligationsTable /></MemoryRouter>);
const shown = (id: string) => screen.queryAllByTestId(`obligations-row-${id}`).length > 0;

describe('PropertyObligationsTable', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('Views_TellProblemsAndCountriesApart', () => {
    answer.rows = [
      row('A'),
      row('B', { istat: status('Problem', { count: 1, reason: 'credentials_refused' }) }),
      row('C', { area: 'Ticino', cinStatus: null, istat: status('NotRequired'), touristTax: status('NotRequired') }),
      row('D', { cinStatus: 'Missing', police: status('ToDo', { count: 2 }) }),
    ];
    show();
    expect(screen.getByTestId('istat-credentials-refused')).toHaveTextContent('Casa B');
    expect(screen.getAllByText('Da inviare: 2').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('obligations-view-switzerland')).toBeNull();
    fireEvent.click(screen.getByTestId('obligations-view-problems'));
    expect(['A', 'B', 'C', 'D'].filter(shown)).toEqual(['B', 'D']);
    fireEvent.click(screen.getByTestId('obligations-view-ticino'));
    expect(['A', 'B', 'C', 'D'].filter(shown)).toEqual(['C']);
  });

  it('OnlyItaly_HasNoCountryViewsAndNoNotice', () => {
    answer.rows = [row('A'), row('B')];
    show();
    expect(screen.queryByTestId('obligations-view-italy')).toBeNull();
    expect(screen.queryByTestId('istat-credentials-refused')).toBeNull();
  });
});
