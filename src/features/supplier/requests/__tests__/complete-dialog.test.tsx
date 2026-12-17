import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import type { SupplierServiceRequest } from '@/types/service-request';
import { CompleteDialog } from '../complete-dialog';

const api = vi.hoisted(() => ({
  markServiceRequestChecklistItem: vi.fn(),
  uploadServiceRequestPhoto: vi.fn(),
}));
vi.mock('@/api/service-requests.api', () => api);

const REQUEST = {
  id: 'sr-1',
  category: 'cleaning',
  status: 'InCorso',
  scheduledStart: '2026-12-01T09:00:00Z',
  scheduledEnd: '2026-12-01T11:00:00Z',
  startedAt: '2026-12-01T09:05:00Z',
  allowsPhotoInsteadOfReport: true,
  requiredAfterPhotos: 2,
  checklist: [
    { id: 'cleaning.rooms', done: true, doneAt: '2026-12-01T09:30:00Z' },
    { id: 'cleaning.trash', done: false, doneAt: null },
  ],
  workPhotos: [],
} as unknown as SupplierServiceRequest;

function renderDialog(overrides: Partial<SupplierServiceRequest> = {}) {
  const onConfirm = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <I18nextProvider i18n={i18n}>
        <CompleteDialog request={{ ...REQUEST, ...overrides }} isPending={false} onCancel={vi.fn()} onConfirm={onConfirm} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return { onConfirm };
}

const confirmButton = () => screen.getByTestId('completion-confirm');
const photoFile = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

describe('the completion of a job with a to-do list (supplier web)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
    api.markServiceRequestChecklistItem.mockResolvedValue(undefined);
    api.uploadServiceRequestPhoto.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('CompleteDialog_TicksAndFinalPhotos_UnlockTheCompletion', async () => {
    const { onConfirm } = renderDialog();
    expect(confirmButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Rifiuti portati via' }));
    await waitFor(() => expect(api.markServiceRequestChecklistItem).toHaveBeenCalledWith('sr-1', 'cleaning.trash', true));
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Aggiungi foto finali'), { target: { files: [photoFile('a.jpg'), photoFile('b.jpg')] } });
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    expect(api.uploadServiceRequestPhoto).toHaveBeenCalledWith('sr-1', expect.any(Array), 'After');
    expect(screen.getByText('Lista completa e foto caricate: puoi chiudere il lavoro.')).toBeInTheDocument();

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('CompleteDialog_ArrivalPhotoRequired_StaysLockedUntilItIsThere', async () => {
    const after = (id: string) => ({ id, url: `/p/${id}`, uploadedAt: '2026-12-01T10:30:00Z', phase: 'After' as const });
    const { onConfirm } = renderDialog({
      requiredBeforePhotos: 1,
      checklist: [{ id: 'cleaning.rooms', done: true, doneAt: '2026-12-01T09:30:00Z' }],
      workPhotos: [after('p1'), after('p2')],
    });

    expect(screen.getByText('Foto all’arrivo 0 di 1 · Lista 1 di 1 · Foto finali 2 di 2')).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Aggiungi foto all’arrivo'), { target: { files: [photoFile('arrivo.jpg')] } });
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    expect(api.uploadServiceRequestPhoto).toHaveBeenCalledWith('sr-1', expect.any(Array), 'Before');

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('CompleteDialog_GuestService_ClosesWithTheListAloneAndAsksNoPhotos', async () => {
    const { onConfirm } = renderDialog({
      category: 'excursions',
      proofKind: 'GuestService',
      requiredAfterPhotos: 0,
      requiredBeforePhotos: 0,
      checklist: [{ id: 'excursion.done', done: false, doneAt: null }],
    });

    expect(screen.queryByLabelText('Aggiungi foto finali')).toBeNull();
    expect(screen.getByText(/niente foto delle persone/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Escursione svolta' }));
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('CompleteDialog_OpenItem_AsksForAReportInsteadOfTheTick', async () => {
    const after = (id: string) => ({ id, url: `/p/${id}`, uploadedAt: '2026-12-01T10:30:00Z', phase: 'After' as const });
    const { onConfirm } = renderDialog({ workPhotos: [after('p1'), after('p2')] });

    expect(screen.getByText(/Voci non spuntate: Rifiuti portati via/)).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Resoconto del lavoro'), { target: { value: 'Cassonetto pieno, sacchi lasciati in cantina' } });
    fireEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith('Cassonetto pieno, sacchi lasciati in cantina');
  });

  it('CompleteDialog_TickNotSaved_PutsTheItemBackAndSaysSo', async () => {
    api.markServiceRequestChecklistItem.mockRejectedValue(new Error('offline'));
    renderDialog();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Rifiuti portati via' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Non è stato possibile salvare la voce. Riprova.');
    expect(screen.getByRole('checkbox', { name: 'Rifiuti portati via' })).not.toBeChecked();
  });
});
