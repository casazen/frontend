import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PropertyStep } from '../property-step';

vi.mock('@/queries/use-properties', () => ({
  useProperties: vi.fn(() => ({
    data: [
      { id: 'prop-it', name: 'Casa Bari', city: 'Bari', country: 'IT' },
      { id: 'prop-ch', name: 'Casa Lugano', city: 'Lugano', country: 'CH' },
    ],
    isLoading: false,
    isError: false,
    error: null,
    isFetching: false,
    refetch: vi.fn(),
  })),
  useProperty: vi.fn(() => ({ data: undefined })),
}));

describe('PropertyStep', () => {
  it('never offers a property outside Italy for a lease', () => {
    render(
      <MemoryRouter>
        <PropertyStep value="" onChange={vi.fn()} imported={false} />
      </MemoryRouter>,
    );

    const select = screen.getByTestId('lease-property-select');
    expect(within(select).getByRole('option', { name: 'Casa Bari — Bari' })).toBeInTheDocument();
    expect(within(select).queryByRole('option', { name: 'Casa Lugano — Lugano' })).not.toBeInTheDocument();
  });
});
