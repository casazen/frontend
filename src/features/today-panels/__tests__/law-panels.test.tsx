import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { openPanel, BOOKING, problem, PROPERTY, submit, workOf } from './open-panel';

const alloggiati = vi.hoisted(() => ({ getStatus: vi.fn(), getGuestSummary: vi.fn(), send: vi.fn() }));
const archive = vi.hoisted(() => ({ uploadProof: vi.fn() }));
const credentials = vi.hoisted(() => ({ set: vi.fn(), verify: vi.fn() }));
const wizard = vi.hoisted(() => ({ getTouristTax: vi.fn(), recordTouristTaxRefund: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/api/alloggiati.api', async (original) => ({ ...await original<object>(), alloggiatiApi: alloggiati }));
vi.mock('@/api/compliance-archive.api', async (original) => ({ ...await original<object>(), complianceArchiveApi: archive }));
vi.mock('@/api/questura-credentials.api', () => ({ questuraCredentialsApi: credentials }));
vi.mock('@/api/checkin-wizard.api', async (original) => ({ ...await original<object>(), checkInWizardApi: wizard }));

const status = { bookingId: BOOKING, status: 'DaInviareManualmente', confirmationNumber: null, errorCode: null, reportedAt: null, deadlineAt: '2026-12-18T21:00:00Z', isShortStay: false, hoursUntilDeadline: 8, isOverdue: false, dataComplete: true, directSubmission: true };
const summary = { bookingId: BOOKING, status: 'DaInviareManualmente', arrivalDate: '2026-12-18', stayDays: 2, stayExceedsMaxDays: false, declaredGuests: 1, dataComplete: true, exportReady: true, missingCodeTables: [], guests: [] };
const proof = new File(['%PDF-1.4'], 'prova-TEST.pdf', { type: 'application/pdf' });

beforeAll(async () => { await import('../law/alloggiati-panel'); });

beforeEach(async () => {
  await i18n.changeLanguage('it');
  for (const api of [alloggiati, archive, credentials, wizard]) for (const call of Object.values(api)) call.mockReset().mockResolvedValue({});
});

describe('the guests to report to the police', () => {
  const report = workOf({ activityType: 'AlloggiatiDeadline' }, { action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: BOOKING });

  beforeEach(() => {
    alloggiati.getStatus.mockResolvedValue(status);
    alloggiati.getGuestSummary.mockResolvedValue(summary);
  });

  it('asks to check the data, and shows the refusal of the portal instead of «Fatto»', async () => {
    alloggiati.send.mockRejectedValue(problem('alloggiati_send_not_accepted'));
    openPanel(report);
    const check = await screen.findByRole('checkbox', { name: /I dati corrispondono ai documenti/ });
    submit();
    expect(alloggiati.send).not.toHaveBeenCalled();
    fireEvent.click(check);
    submit();
    expect(await screen.findByTestId('panel-error')).toBeInTheDocument();
    expect(screen.queryByTestId('panel-done')).not.toBeInTheDocument();
  });

  it('is done only when the portal has taken the data', async () => {
    alloggiati.send.mockResolvedValue({ ...status, status: 'SentReceiptPending' });
    openPanel(report);
    fireEvent.click(await screen.findByRole('checkbox', { name: /I dati corrispondono ai documenti/ }));
    submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Alloggiati Web ha acquisito i dati');
    expect(alloggiati.send).toHaveBeenCalledExactlyOnceWith(BOOKING);
  });

  it('never offers to send again when the outcome is not known', async () => {
    alloggiati.getStatus.mockResolvedValue({ ...status, status: 'ToVerify' });
    openPanel(report);
    expect(await screen.findByTestId('alloggiati-waiting')).toHaveTextContent('Controlla su Alloggiati Web prima di inviare di nuovo');
    expect(screen.queryByTestId('panel-submit')).not.toBeInTheDocument();
  });
});

describe('the ISTAT proof', () => {
  const istat = workOf({ activityType: 'IstatDeadline', bookingId: undefined } as never, { action: 'UploadIstatProof', entityType: 'PropertyPeriod:2026-11', entityId: PROPERTY });

  it('is filed for the month and the home of the activity', async () => {
    openPanel(istat);
    const field = await screen.findByTestId('panel-proof-file');
    submit();
    expect(archive.uploadProof).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { files: [proof] } });
    submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Prova ISTAT di novembre 2026 archiviata');
    expect(archive.uploadProof).toHaveBeenCalledExactlyOnceWith({ propertyId: PROPERTY, kind: 'IstatProof', day: '2026-11-01', file: proof });
  });
});

describe('the credentials of Alloggiati Web', () => {
  const renew = workOf({ activityType: 'PoliceCredentials' }, { action: 'RenewPoliceCredentials', entityType: 'Property', entityId: PROPERTY });

  async function fill() {
    openPanel(renew);
    await screen.findByTestId('panel-submit');
    for (const [index, value] of ['utente-test', 'password-test', 'chiave-test'].entries()) {
      const field = document.querySelectorAll<HTMLInputElement>('#questura-username, #questura-password, #questura-wsKey')[index];
      if (!field) throw new Error('missing field');
      fireEvent.change(field, { target: { value } });
    }
    submit();
  }

  it('are tried at once, and a refusal is not a success', async () => {
    credentials.verify.mockResolvedValue({ outcome: 'Refused' });
    await fill();
    expect(await screen.findByTestId('panel-error')).toHaveTextContent('La Questura non accetta queste credenziali');
    expect(screen.queryByTestId('panel-done')).not.toBeInTheDocument();
  });

  it('say that they were only saved where they cannot be tried', async () => {
    credentials.verify.mockResolvedValue({ outcome: 'NotVerifiable' });
    await fill();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Credenziali salvate');
    expect(screen.getByTestId('panel-done')).not.toHaveTextContent('verificate');
  });
});

describe('the tourist tax to give back', () => {
  const refund = workOf({ activityType: 'TouristTaxRefundDue' }, { action: 'ReviewBooking', entityType: 'Booking', entityId: BOOKING });
  const collection = { refundDue: 3, held: 12, cardRefundable: 0, currency: 'EUR' };

  it('records the amount due and how it was given back, without offering the card when it was not used', async () => {
    wizard.getTouristTax.mockResolvedValue({ collection });
    openPanel(refund);
    const cash = await screen.findByRole('radio', { name: /Contanti/ });
    expect(screen.queryByRole('radio', { name: /carta/ })).not.toBeInTheDocument();
    submit();
    expect(wizard.recordTouristTaxRefund).not.toHaveBeenCalled();
    fireEvent.click(cash);
    submit();
    await screen.findByTestId('panel-done');
    expect(wizard.recordTouristTaxRefund).toHaveBeenCalledExactlyOnceWith(BOOKING, { amount: 3, method: 'Cash' });
  });

  it('asks how much when the rule does not know it, up to what was collected', async () => {
    wizard.getTouristTax.mockResolvedValue({ collection: { ...collection, refundDue: 0 } });
    openPanel(refund);
    const amount = await screen.findByLabelText(/Importo restituito/);
    fireEvent.click(screen.getByRole('radio', { name: /Contanti/ }));
    fireEvent.change(amount, { target: { value: '12,01' } });
    submit();
    expect(wizard.recordTouristTaxRefund).not.toHaveBeenCalled();
    fireEvent.change(amount, { target: { value: '4,50' } });
    submit();
    await waitFor(() => expect(wizard.recordTouristTaxRefund).toHaveBeenCalledExactlyOnceWith(BOOKING, { amount: 4.5, method: 'Cash' }));
  });
});
