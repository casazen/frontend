import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { Booking } from '@/types';
import type { BookingMoney, BookingOwnerNet } from '@/types/booking-workspace.types';
import { BalancePanel } from '../payments/balance-panel';
import { ChargesPanel } from '../payments/charges-panel';
import { CommissionPanel } from '../payments/commission-panel';
import { OwnerNetCascade } from '../payments/owner-net-panel';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('@/queries/use-booking-workspace', () => ({ useBookingOwnerNet: () => ({}), useRemoveBookingCharge: () => ({ mutate: remove, isPending: false }), useAddBookingCharge: () => ({}) }));

const remove = vi.hoisted(() => vi.fn());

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
    render(<MemoryRouter><ChargesPanel canWrite booking={BOOKING} money={money([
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

  it('shows the cost of the payment under the commission of the channel, on what the channel collects', () => {
    render(<MemoryRouter><CommissionPanel booking={BOOKING} money={{ ...money([]), channelShare: 960, channelCommission: 144, channelCommissionPercent: 15, channelPaymentFee: 13.44,
      expectedPayout: { amount: 802.56, expectedOn: '2026-12-23', source: 'Channel' } }} /></MemoryRouter>);
    expect(screen.getByRole('row', { name: /Costo del pagamento \(1,4%\)/ })).toHaveTextContent(/960,00.*−13,44/);
    expect(screen.getByRole('row', { name: /Accredito atteso/ })).toHaveTextContent('802,56');
  });

  it('shows what the card payments of a direct booking cost, and nothing without them', () => {
    const { unmount } = render(<MemoryRouter><CommissionPanel booking={BOOKING} money={{ ...money([]), cardCost: { base: 960, fee: 13.44, net: 946.56 } }} /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Costo dei pagamenti' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Costo del pagamento \(1,4%\)/ })).toHaveTextContent(/960,00.*−13,44/);
    expect(screen.getByRole('row', { name: /Netto incassato con carta/ })).toHaveTextContent('946,56');
    unmount();
    render(<MemoryRouter><CommissionPanel booking={BOOKING} money={money([])} /></MemoryRouter>);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('has no tax document column when the server does not say', () => {
    render(<MemoryRouter><ChargesPanel canWrite booking={BOOKING} money={money([{ kind: 'Stay', label: 'Soggiorno', amount: 870, payer: 'Channel' }])} /></MemoryRouter>);
    expect(screen.queryByRole('columnheader', { name: 'Documento fiscale' })).toBeNull();
  });

  it('removes only an unpaid charge added by the host, after a confirmation', () => {
    const charge = { inPrice: false, settledAt: null, settledWith: null, agreedTime: null, agreedCalendar: null, creditedOn: null };
    render(<MemoryRouter><ChargesPanel canWrite booking={BOOKING} money={money([
      { kind: 'Extra', label: 'Culla', amount: 20, payer: 'Guest', charge: { ...charge, id: 'c-1', name: 'Culla', amount: 20, addedByHost: true, settled: false } },
      { kind: 'Extra', label: 'Transfer', amount: 40, payer: 'Guest', charge: { ...charge, id: 'c-2', name: 'Transfer', amount: 40, addedByHost: true, settled: true } },
      { kind: 'Extra', label: 'Colazione', amount: 10, payer: 'Guest', charge: { ...charge, id: 'c-3', name: 'Colazione', amount: 10, addedByHost: false, settled: false } },
    ])} /></MemoryRouter>);
    const name = (item: string) => i18n.t('bookingWorkspace.charges.remove', { name: item });
    expect(screen.queryByRole('button', { name: name('Transfer') })).toBeNull();
    expect(screen.queryByRole('button', { name: name('Colazione') })).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: name('Culla') })[0]);
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: i18n.t('bookingWorkspace.charges.removeConfirm') }));
    expect(remove).toHaveBeenCalledWith('c-1', expect.anything());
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
    render(<OwnerNetCascade net={net} />);
    const [approved, pending] = screen.getAllByTestId('owner-net-adjustment');
    expect(approved).toHaveTextContent(/Sostituzione lampadine.*Marta R\..*15\/12/);
    expect(pending).toHaveTextContent('in attesa di approvazione, fuori dal netto');
  });

  const ownerNet = (owner: Partial<BookingOwnerNet['owners'][number]>): BookingOwnerNet => ({
    status: 'Estimate', currency: 'EUR', period: { year: 2026, month: 12 }, net: 640, issues: [],
    owners: [{ ownerId: 'o-1', ownerName: 'Proprietario Test', sharePercent: 100, net: 640, lines: [], ...owner }],
  });

  it('OwnerNet_CostsOfTheMandate_AreNamedOneByOneAndTheCommissionSaysWhose', () => {
    render(<OwnerNetCascade agency="Agenzia Test" net={ownerNet({
      agencyRule: { percent: 20, netOfChannel: true, includesCleaning: false },
      lines: [
        { kind: 'AgencyCommission', label: 'Commissione', amount: -160 },
        { kind: 'Costs', label: 'Costi', amount: -60 },
      ],
      costs: [{ kind: 'Cleaning', description: null, amount: -45 }, { kind: 'Linen', description: null, amount: -12 }],
    })} />);
    expect(screen.getByRole('row', { name: /− Commissione Agenzia Test \(20%\)/ })).toBeInTheDocument();
    const [cleaning, linen] = screen.getAllByTestId('owner-net-cost');
    expect(cleaning).toHaveTextContent(/− Pulizie\s*−45,00/);
    expect(linen).toHaveTextContent(/− Biancheria\s*−12,00/);
    expect(screen.getByRole('row', { name: /Altri costi/ })).toHaveTextContent(/−3,00/);
  });

  it('OwnerNet_WithholdingOfTheOwner_IsTakenOffTheNet', () => {
    render(<OwnerNetCascade net={ownerNet({ withholding: { applies: true, ratePercent: 21, withheldByPortal: false, baseAmount: 1000, amount: 210, netAfter: 430 } })} />);
    expect(screen.getByRole('row', { name: /Netto prima della ritenuta/ })).toHaveTextContent(/640,00/);
    expect(screen.getByTestId('owner-net-withholding')).toHaveTextContent(/Ritenuta 21% su 1\.?000,00.*−210,00/);
    expect(screen.getByTestId('owner-net-total')).toHaveTextContent(/430,00/);
  });

  it('OwnerNet_WithholdingNotYetKnown_SaysTheNetIsBeforeIt', () => {
    render(<OwnerNetCascade net={ownerNet({ withholding: { applies: true, ratePercent: 21, withheldByPortal: false, amount: null, netAfter: null } })} />);
    expect(screen.getByTestId('owner-net-withholding')).toHaveTextContent("Al lordo: c'è una ritenuta 21% da applicare");
    expect(screen.getByRole('row', { name: /al lordo della ritenuta/ })).toHaveTextContent(/640,00/);
  });

  it('Balance_TouristTax_IsToldApartInsideTheTotal', () => {
    render(<BalancePanel money={{ ...money([
      { kind: 'Stay', label: 'Soggiorno', amount: 261.3, payer: 'Guest' },
      { kind: 'TouristTax', label: 'Tassa di soggiorno', amount: 18, payer: 'Guest' },
    ]), total: 279.3, collected: 279.3, toCollect: 0, toCollectFromGuest: 0, toCollectFromChannel: 0 }} />);
    expect(screen.getByText('Soggiorno ed extra').closest('div')).toHaveTextContent(/261,30/);
    expect(screen.getByText(/Tassa di soggiorno/).closest('div')).toHaveTextContent(/da versare al Comune\s*18,00/);
  });
});
