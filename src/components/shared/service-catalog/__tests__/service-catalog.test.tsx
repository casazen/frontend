import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import '@/i18n/config';
import { ServiceCatalog } from '../service-catalog';

it('lets guests search and order compact offers without first opening the extra filters', () => {
  render(<ServiceCatalog compact language="it" items={[
    { id: 'a', name: 'Colazione', price: 18 },
    { id: 'b', name: 'Caffè', price: 4 },
  ]} />);
  expect(screen.queryByRole('spinbutton')).toBeNull();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'low' } });
  expect(screen.getAllByRole('article')[0]).toHaveAccessibleName('Caffè');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Colazione' } });
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByRole('article')).toHaveAccessibleName('Colazione');
});

it('keeps the order behind the filters in the full catalogue', () => {
  render(<ServiceCatalog language="it" items={[
    { id: 'a', name: 'Colazione', category: 'Cucina', price: 18 },
    { id: 'b', name: 'Caffè', category: 'Bar', price: 4 },
  ]} />);
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Filtri' }));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'low' } });
  expect(screen.getAllByRole('article')[0]).toHaveAccessibleName('Caffè');
  expect(screen.getByRole('button', { name: 'Filtri (1)' })).toBeInTheDocument();
});
