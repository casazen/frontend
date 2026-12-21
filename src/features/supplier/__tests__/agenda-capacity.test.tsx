import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { ApiClient } from '@/api/client';
import { AgendaCapacity } from '../components/agenda-capacity';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn() } }));
vi.mock('@/queries/use-supplier-services', () => ({
  useSupplierServices: () => ({ data: { items: [
    { id: 'a', name: 'Escursione', durationMinutes: 240 },
    { id: 'b', name: 'Visita', durationMinutes: 60 },
  ] } }),
}));

it('shows remaining places for the selected service and the sold-out state', async () => {
  await i18n.changeLanguage('it');
  const date = '2026-12-15';
  const client = new QueryClient();
  vi.mocked(ApiClient.get)
    .mockResolvedValueOnce({ days: [{ date, slots: [{
      startUtc: '2026-12-15T08:00:00Z', startLocal: '2026-12-15T09:00:00+01:00',
      endLocal: '2026-12-15T13:00:00+01:00', remainingCapacity: 2,
    }] }] })
    .mockResolvedValueOnce({ days: [{ date, slots: [] }] });
  const result = render(<QueryClientProvider client={client}><AgendaCapacity date={date} /></QueryClientProvider>);
  expect(await screen.findByText('2 posti liberi')).toBeInTheDocument();
  expect(screen.getByText('09:00–13:00')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'b' } });
  expect(await screen.findByText(i18n.t('supplier.agenda.hours.soldOut'))).toBeInTheDocument();
  expect(ApiClient.get).toHaveBeenLastCalledWith('/supplier/preview/slots', { service: 'b', from: date, days: 1 });
  result.unmount();
  client.clear();
});
