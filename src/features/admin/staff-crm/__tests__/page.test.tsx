import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { StaffCrmPage } from '../page';
import { initial } from '../model';

vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ action }: { action: React.ReactNode }) => <header>{action}</header>,
}));

afterEach(() => {
  vi.restoreAllMocks();
});

it('selects across pages, clears selections on filtering and opens the correct profile', async () => {
  const prospects = Array.from({ length: 30 }, (_, i) => ({
    ...initial,
    revision: 1,
    name: 'PM ' + i,
    id: 'TEST-' + i,
    area: i === 28 ? 'Tremezzina' : 'Roma',
  }));
  vi.spyOn(ApiClient, 'get').mockResolvedValue({ prospects, history: [], email: false, whatsapp: false });
  const post = vi.spyOn(ApiClient, 'post');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StaffCrmPage />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByText('PM 0')).toBeInTheDocument(), { timeout: 10000 });
  fireEvent.click(screen.getByLabelText('Seleziona tutti i risultati filtrati'));
  expect(screen.getByText('Scrivi a 30 selezionati')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Cerca prospect'), { target: { value: 'Tremezzina' } });
  expect(screen.getByText('Scrivi a 0 selezionati')).toBeDisabled();
  fireEvent.click(screen.getByText('PM 28'));
  expect(screen.getByDisplayValue('PM 28')).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
