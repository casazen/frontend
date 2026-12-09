import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { SupplierClient, SupplierClientDetail } from '@/types/supplier-clients';
import { ClientDetail } from '../client-detail';

const query = vi.hoisted(() => ({ data: undefined as SupplierClientDetail | undefined }));
vi.mock('@/queries/use-supplier-clients', () => ({
  useSupplierClient: () => ({ data: query.data, isLoading: false, isError: false, refetch: vi.fn() }),
}));

vi.mock('@/queries/supplier/use-profile', () => ({ useSupplierCurrency: () => 'EUR' }));

const CLIENT: SupplierClient = {
  id: 'c-1',
  kind: 'host',
  source: 'casazen',
  label: 'Zen Stays',
  anonymized: false,
  jobsAccepted: 3,
  jobsCompleted: 2,
  grossPaidCents: 24000,
  regular: true,
};

function renderDetail(client: SupplierClient = CLIENT) {
  return render(
    <MemoryRouter>
      <ClientDetail client={client} />
    </MemoryRouter>,
  );
}

describe('ClientDetail', () => {
  beforeEach(async () => {
    query.data = { ...CLIENT, recentJobs: [{ requestId: 'r-1', category: 'laundry', status: 'Completato', phase: 'completed', amountCents: 4000 }] };
    await i18n.changeLanguage('it');
  });

  it('ClientDetail_Head_ShowsTheInitialsOfTheClientWithItsKind', () => {
    renderDetail();

    const detail = screen.getByTestId('supplier-client-detail');
    expect(detail.querySelector('[data-monogram]')).toHaveTextContent('ZS');
    expect(detail).toHaveTextContent('Host');
    expect(detail).toHaveTextContent('Abituale');
  });

  it('ClientDetail_AnonymizedClient_ShowsAnIconInsteadOfInitials', () => {
    query.data = { ...CLIENT, anonymized: true, label: null, kind: 'private', recentJobs: [] };
    renderDetail({ ...CLIENT, anonymized: true, label: null, kind: 'private' });

    const detail = screen.getByTestId('supplier-client-detail');
    expect(detail.querySelector('[data-monogram]')).toBeNull();
    expect(detail.querySelector('svg.lucide-user-round')).not.toBeNull();
  });

  it('ClientDetail_RecentJobs_ShowTheIconOfTheirCategory', () => {
    renderDetail();

    expect(screen.getByTestId('supplier-client-job-r-1').querySelector('[data-category-mark="laundry"] svg.lucide-shirt')).not.toBeNull();
  });
});
