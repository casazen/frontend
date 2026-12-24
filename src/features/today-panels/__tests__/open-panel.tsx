import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { HomeRow } from '@/features/dashboard/lib/home-model';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useTodayPanel } from '../use-today-panel';

export const BOOKING = '7d4eaf30-9b5c-4e8d-9f20-3c4d5e6f7a83';
export const PROPERTY = '6c3d9e2f-8a4b-4d7c-8e1f-2b3c4d5e6f72';

export function workOf(row: Partial<HomeRow>, activity?: { action?: string; entityType?: string; entityId?: string }): WorkItem {
  const source = activity ? { activity: { id: 'activity', ...activity } } : row.source;
  return {
    row: { id: 'work', title: 'Lavoro di prova', property: { id: PROPERTY, name: 'Trullo di prova' }, ...row, source } as HomeRow,
    group: 'today', index: 0, propertyId: PROPERTY, bookingId: BOOKING,
  };
}

// eslint-disable-next-line react-refresh/only-export-components -- a helper of the tests, never served by the dev server
function Opener({ item, onDetails }: { item: WorkItem; onDetails: () => void }) {
  const panel = useTodayPanel({ items: [item], today: '2026-12-18', phone: false, onDetails });
  return <><button type="button" onClick={() => panel.open(item)}>apri</button>{panel.element}</>;
}

export function openPanel(item: WorkItem, onDetails = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Opener item={item} onDetails={onDetails} /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'apri' }));
}

export const submit = () => fireEvent.click(screen.getByTestId('panel-submit'));
export const problem = (code: string, status = 409) => Object.assign(new Error(code), { isAxiosError: true, response: { status, data: { code, detail: `Dettaglio ${code}` } } });
