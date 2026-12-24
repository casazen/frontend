import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { ServiceRequest } from '@/types/service-request';
import { MarkPaidDialog } from '../mark-paid-dialog';

const base = {
  id: 'sr-1',
  category: 'cleaning',
  status: 'Completato',
  paymentMode: 'Manual',
  supplierName: 'Pulizie Test',
  supplierContact: { hostOrigin: true },
} as unknown as ServiceRequest;

function open(request: Partial<ServiceRequest>) {
  const onConfirm = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MarkPaidDialog request={{ ...base, ...request }} isPending={false} onCancel={vi.fn()} onConfirm={onConfirm} />
    </QueryClientProvider>,
  );
  return onConfirm;
}

describe('MarkPaidDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('shows the list, the open items and the report, and confirms only once the work is checked', () => {
    const onConfirm = open({
      checklist: [
        { id: 'cleaning.bathrooms', done: true, doneAt: '2026-07-22T08:00:00Z' },
        { id: 'cleaning.amenities', done: false, doneAt: null },
      ] as ServiceRequest['checklist'],
      completionNotes: 'Kit di cortesia esaurito',
    });

    const proof = within(screen.getByTestId('mark-paid-proof'));
    expect(proof.getByText('Bagni puliti e igienizzati').closest('li')).toHaveTextContent('Fatto alle 10:00');
    expect(proof.getByText('Asciugamani e kit di cortesia pronti').closest('li')).toHaveTextContent('Non fatto');
    expect(proof.getByText('«Kit di cortesia esaurito»')).toBeInTheDocument();
    expect(screen.queryByTestId('work-proof-missing')).not.toBeInTheDocument();
    expect(screen.getByTestId('mark-paid-confirm')).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Ho controllato il lavoro del fornitore'));
    fireEvent.click(screen.getByTestId('mark-paid-confirm'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('says that a trusted supplier left no proof and asks to accept it before paying', () => {
    const onConfirm = open({ checklist: [], workPhotos: [] });

    expect(screen.getByTestId('work-proof-missing')).toHaveTextContent('Nessuna prova del lavoro');
    expect(screen.getByTestId('mark-paid-confirm')).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Pago anche senza prove del lavoro'));
    fireEvent.click(screen.getByTestId('mark-paid-confirm'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
