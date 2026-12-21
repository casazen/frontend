import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { Booking } from '@/types';
import type { BookingMoney, BookingOwnerNet } from '@/types/booking-workspace.types';
import { BookingPaymentsWorkspace, OwnerNetCascade } from '../booking-payments-workspace';

vi.mock('../../components/booking-fiscal-documents', () => ({ BookingFiscalDocuments: () => null }));
vi.mock('../../components/booking-ledger-section', () => ({ BookingLedgerSection: () => null }));
vi.mock('../../lib/fiscal-documents-on', () => ({ useFiscalDocumentsOn: () => false }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('@/hooks/use-commercial-profile', () => ({ useCommercialModule: () => true }));
vi.mock('@/features/settings-center/use-see-plan-path', () => ({ useSeePlanPath: () => '/plan' }));
vi.mock('@/queries/use-booking-workspace', () => ({ useBookingOwnerNet: () => ({}), useBookingPaymentLink: () => ({}) }));

const BOOKING = { id: 'b-1', status: 'Confirmed', source: 'BookingCom' } as unknown as Booking;

function money(lines: BookingMoney['lines']): BookingMoney {
  return {
    currency: 'EUR', total: 1005, collected: 30, toCollect: 975, toCollectFromGuest: 15, toCollectFromChannel: 960, collector: 'Channel',
    channelCommission: null, expectedPayout: null, lines,
  };
}

describe('Addebiti of the booking', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('says for each line whether its tax document was issued', () => {
    render(<MemoryRouter><BookingPaymentsWorkspace booking={BOOKING} money={money([
      { kind: 'Stay', label: 'Soggiorno', amount: 870, payer: 'Channel', fiscalDocument: 'Issued', fiscalDocumentNumber: 'TEST-12' },
      { kind: 'TouristTax', label: 'Tassa di soggiorno', amount: 15, payer: 'Guest', fiscalDocument: 'NotRequired', fiscalDocumentNumber: null },
      { kind: 'Extra', label: 'Late check-out', amount: 30, payer: 'Guest', fiscalDocument: 'ToIssue', fiscalDocumentNumber: null },
      { kind: 'Cleaning', label: 'Pulizie', amount: 90, payer: 'Channel', fiscalDocument: null, fiscalDocumentNumber: null },
    ])} /></MemoryRouter>);
    expect(screen.getByRole('columnheader', { name: 'Documento fiscale' })).toBeInTheDocument();
    expect(screen.getByTestId('booking-money-fiscal-0')).toHaveTextContent('Emesson. TEST-12');
    expect(screen.getByTestId('booking-money-fiscal-1')).toHaveTextContent('Non previsto');
    expect(screen.getByTestId('booking-money-fiscal-2')).toHaveTextContent('Da emettere');
    expect(screen.getByTestId('booking-money-fiscal-3')).toHaveTextContent('—');
  });

  it('has no tax document column when the server does not say', () => {
    render(<MemoryRouter><BookingPaymentsWorkspace booking={BOOKING} money={money([{ kind: 'Stay', label: 'Soggiorno', amount: 870, payer: 'Channel' }])} /></MemoryRouter>);
    expect(screen.queryByRole('columnheader', { name: 'Documento fiscale' })).toBeNull();
  });

  it('marks the costs charged by hand to the owner, with who and when', () => {
    const net: BookingOwnerNet = {
      status: 'Estimate', currency: 'EUR', period: { year: 2026, month: 12 }, net: 556.86, issues: [],
      owners: [{
        ownerId: 'o-1', ownerName: 'Immobiliare Test', sharePercent: 100, net: 556.86,
        lines: [
          { kind: 'Base', label: 'Base di calcolo', amount: 727.32, subtotal: true },
          { kind: 'Costs', label: 'Costi', amount: -25, manual: true },
          { kind: 'Net', label: 'Netto proprietario', amount: 556.86 },
        ],
        adjustments: [
          { chargeId: 'c-1', description: 'Sostituzione lampadine', amount: 25, status: 'Approved', counted: true, authorName: 'Marta R.', editedAt: '2026-12-15T09:00:00Z' },
          { chargeId: 'c-2', description: 'Tenda nuova', amount: 40, status: 'Pending', counted: false, authorName: null, editedAt: '2026-12-16T09:00:00Z' },
        ],
      }],
    };
    const { container } = render(<OwnerNetCascade net={net} />);
    expect(container.querySelector('[data-manual]')).toHaveTextContent('CostiModificato a mano');
    const list = screen.getByTestId('owner-net-adjustments');
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Sostituzione lampadineModificato a mano · Marta R., 15/12/2026');
    expect(within(list).getAllByRole('listitem')[1]).toHaveTextContent('in attesa di approvazione, fuori dal netto');
  });
});
