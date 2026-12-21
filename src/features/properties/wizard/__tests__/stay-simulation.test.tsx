import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import i18n from '@/i18n/config';
import { ordinaryNight } from '@/lib/ordinary-night';
import { NEW_PROPERTY_DEFAULTS, type PropertyWizardValues } from '../property-wizard-model';
import { simulateStay, simulatedRefund } from '../stay-simulation';
import { StayPreview } from '../steps/stay-preview';

vi.mock('@/queries/use-properties', () => ({ useCancellationPolicies: () => ({ data: [] }) }));

const house: PropertyWizardValues = {
  ...NEW_PROPERTY_DEFAULTS,
  nightlyRate: '100',
  cleaningFee: '40',
  childBands: [{ fromAge: '4', toAge: '12', amount: '15' }],
  stayDiscounts: [2, 3, 5, 7, 12].map((minNights, index) => ({ minNights: String(minNights), percentOff: ['1', '2', '5', '10', '15'][index] })),
  petsPolicy: 'Yes',
  petFee: '20',
  extraGuestFee: '30',
};
const stay = { arrival: '2027-06-10', nights: 7, childAge: 8, pet: false };

describe('Price preview', () => {
  it('rounds half a cent up on Friday and Saturday only', () => {
    expect(ordinaryNight('2027-06-10', 100.05, 10).price).toBe(10005);
    expect(ordinaryNight('2027-06-11', 100.05, 10).price).toBe(11006);
    expect(ordinaryNight('2027-06-12', 100.05, 10).price).toBe(11006);
    expect(ordinaryNight('2027-06-13', 100.05, 10).price).toBe(10005);
  });

  it('discounts accommodation only, using the highest qualifying threshold', () => {
    expect(simulateStay(house, stay)).toMatchObject({ total: 77500, discount: 7000, child: 10500, cleaning: 4000 });
    expect(simulateStay({ ...house, weekendSurcharge: '20' }, stay)).toMatchObject({ total: 81100, discount: 7400, weekend: 4000 });
    expect(simulateStay(house, { ...stay, childAge: 3, pet: true })).toMatchObject({ total: 69000, child: 0, petAmount: 2000 });
    expect(simulateStay({ ...house, petFeeUnit: 'PerNight' }, { ...stay, pet: true })).toMatchObject({ petAmount: 14000 });
  });

  it('refuses ambiguous age bands and invalid durations', () => {
    expect(simulateStay({ ...house, childBands: [...house.childBands, { fromAge: '12', toAge: '14', amount: '20' }] }, stay)).toHaveProperty('error');
    expect(simulateStay(house, { ...stay, nights: 0 })).toHaveProperty('error');
  });

  it('respects custom refund windows only for short stays', () => {
    const policy = { fullRefundHours: 120, partialRefundHours: 48, partialRefundPercent: 50 };
    expect(simulatedRefund(policy, { cancellationFullRefundHours: 72 }, 7)).toEqual({ ...policy, fullRefundHours: 72 });
    expect(simulatedRefund(policy, { cancellationRefundType: 'NonRefundable' }, 27).partialRefundPercent).toBe(0);
    expect(simulatedRefund(policy, { cancellationRefundType: 'NonRefundable' }, 28)).toEqual(policy);
  });

  it('updates for age, pets and duration and keeps the deposit separate', async () => {
    await i18n.changeLanguage('it');
    function Sample() {
      const form = useForm<PropertyWizardValues>({ defaultValues: house });
      return <StayPreview form={form} currency="EUR" property={{ damageDeposit: 100 }} supplements discounts />;
    }
    render(<Sample />);
    expect(screen.getByTestId('stay-preview')).toHaveTextContent('Nessuna politica scelta');
    expect(screen.getByTestId('stay-preview-total')).toHaveTextContent('670');
    fireEvent.change(screen.getByLabelText('Età del bambino'), { target: { value: '8' } });
    expect(screen.getByTestId('stay-preview-total')).toHaveTextContent('775');
    fireEvent.click(screen.getByLabelText('Con animali'));
    expect(screen.getByTestId('stay-preview-total')).toHaveTextContent('795');
    fireEvent.change(screen.getByLabelText('Notti'), { target: { value: '1' } });
    expect(screen.getByTestId('stay-preview-total')).toHaveTextContent('175');
  });
});
