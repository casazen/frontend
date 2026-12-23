import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { StaffCrmPage } from '../page';
import { initial, type Activity, type Prospect } from '../model';

vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ action }: { action: React.ReactNode }) => <header>{action}</header>,
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const record = (part: Partial<Prospect>): Prospect => ({ ...initial, revision: 1, ...part });

function open(prospects: Prospect[], history: Activity[] = [], path = '/app/admin/crm') {
  vi.spyOn(ApiClient, 'get').mockResolvedValue({ prospects, history, email: false, whatsapp: false, templateText: '', template: '', language: '' });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}><StaffCrmPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}
// The rows are in the table and in the cards of the phone: one of the two is hidden by the style sheet.
const table = async () => within(await screen.findByRole('table'));
const selectAll = async () => (await table()).getAllByRole('checkbox')[0];

it('selects across pages, clears the selection on filtering and opens the right record', async () => {
  const post = vi.spyOn(ApiClient, 'post');
  open(Array.from({ length: 26 }, (_, i) => record({ id: `TEST-${i}`, name: `PM ${i}`, area: i === 25 ? 'Tremezzina' : 'Roma' })));
  expect((await table()).getByText('PM 0')).toBeInTheDocument();
  expect(screen.queryByText('PM 25')).toBeNull();
  fireEvent.click(await selectAll());
  fireEvent.click(await screen.findByTestId('list-bulk-write'));
  expect(await screen.findByRole('heading', { name: /(schede|records)$/ })).toBeInTheDocument();
  fireEvent.click(within(screen.getByTestId('staff-crm-composer')).getByRole('button', { name: /^(Annulla|Cancel)$/ }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Tremezzina' } });
  await waitFor(() => expect(screen.queryAllByText('PM 0')).toHaveLength(0));
  expect(screen.queryByTestId('list-bulk-write')).toBeNull();
  fireEvent.click((await table()).getByText('PM 25'));
  expect(await screen.findByDisplayValue('PM 25')).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it('keeps agencies and suppliers in separate lists and selections', async () => {
  open([record({ id: 'a', name: 'Agency Test' }), record({ id: 'b', supplier: true, name: 'Supplier Test' })]);
  expect((await table()).getByText('Agency Test')).toBeInTheDocument();
  fireEvent.click(await selectAll());
  expect(screen.getByTestId('list-bulk-write')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /Fornitori|Suppliers/ }));
  await waitFor(async () => expect((await table()).getByText('Supplier Test')).toBeInTheDocument());
  expect(screen.queryByText('Agency Test')).toBeNull();
  expect(screen.queryByTestId('list-bulk-write')).toBeNull();
});

it('asks before losing the changes of a record and saves them with its revision', async () => {
  const post = vi.spyOn(ApiClient, 'post').mockResolvedValue({});
  open([record({ id: 'a', name: 'Agency Test', revision: 4 })]);
  fireEvent.click((await table()).getByRole('button', { name: 'Agency Test' }));
  fireEvent.change(await screen.findByLabelText(/^(Zona|Area)$/), { target: { value: 'Como Test' } });
  const panel = screen.getByTestId('staff-crm-record');
  fireEvent.click(within(panel).getByRole('button', { name: /^(Annulla|Cancel)$/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continua a modificare|Keep editing/ }));
  fireEvent.submit(panel.querySelector('form')!);
  await waitFor(() => expect(post).toHaveBeenCalledWith('/admin/staff-crm/save', expect.objectContaining({ id: 'a', area: 'Como Test', revision: 4 })));
});

it('cancels a queued campaign only after the confirmation', async () => {
  const post = vi.spyOn(ApiClient, 'post').mockResolvedValue({ count: 1 });
  open([record({ id: 'a', name: 'Agency Test' })],
    [{ id: 'h', prospect: 'a', channel: 'email', subject: 'Demo', state: 'queued', batch: 'B1', date: '2026-12-16T09:00:00Z' }], '/app/admin/crm?tab=history');
  fireEvent.click((await table()).getByRole('button', { name: /Annulla campagna|Cancel campaign/ }));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByTestId('admin-confirm-submit'));
  await waitFor(() => expect(post).toHaveBeenCalledWith('/admin/staff-crm/cancel/B1', {}));
});

it('imports a file only in its own list, after the confirmation', async () => {
  const post = vi.spyOn(ApiClient, 'post').mockResolvedValue({ added: 1 });
  open([]);
  await screen.findByText(/Non ci sono ancora schede|There are no records yet/);
  const input = document.querySelector('input[type=file]')!;
  const file = (rows: unknown) => Object.assign(new File([JSON.stringify(rows)], 'crm.json'), { text: async () => JSON.stringify(rows) });
  fireEvent.change(input, { target: { files: [file([{ id: 'x', name: 'Supplier Test', supplier: true }])] } });
  await Promise.resolve();
  expect(screen.queryByTestId('admin-confirm-dialog')).toBeNull();
  fireEvent.change(input, { target: { files: [file([{ id: 'y', name: 'Agency Test' }])] } });
  fireEvent.click(await screen.findByTestId('admin-confirm-submit'));
  await waitFor(() => expect(post).toHaveBeenCalledWith('/admin/staff-crm/import', [{ id: 'y', name: 'Agency Test', supplier: false }]));
});
