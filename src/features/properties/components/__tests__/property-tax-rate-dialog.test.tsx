import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/config';
import { PropertyTaxRateDialog } from '../property-tax-rate-dialog';

vi.mock('@/features/checkin/wizard/steps/tax-rate-substep', () => ({
  TaxRateSubstep: ({ propertyId, onClose }: { propertyId: string; onClose: () => void }) => <button type="button" onClick={onClose}>rate of {propertyId}</button>,
}));

const Address = () => <output>{useLocation().search}</output>;
const open = (query: string) => render(<MemoryRouter initialEntries={[`/p${query}`]}><PropertyTaxRateDialog propertyId="p-1" /><Address /></MemoryRouter>);

describe('PropertyTaxRateDialog', () => {
  it('stays closed unless the address asks for it', () => {
    open('?tab=details');
    expect(screen.queryByTestId('property-tax-rate-dialog')).not.toBeInTheDocument();
  });

  it('opens on the rate of the property and leaves the rest of the address when it closes', () => {
    open('?tab=details&taxRate=1');
    fireEvent.click(screen.getByText('rate of p-1'));
    expect(screen.queryByTestId('property-tax-rate-dialog')).not.toBeInTheDocument();
    expect(screen.getByText('?tab=details')).toBeInTheDocument();
  });
});
