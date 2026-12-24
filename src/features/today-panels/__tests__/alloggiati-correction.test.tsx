import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { usePanelAction, type PanelOutcome } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { BOOKING, openPanel, problem, submit, workOf } from './open-panel';

const alloggiati = vi.hoisted(() => ({ getStatus: vi.fn(), getGuestSummary: vi.fn(), send: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/api/alloggiati.api', async (original) => ({ ...await original<object>(), alloggiatiApi: alloggiati }));
vi.mock('../stay-guests-panel', async () => {
  const { useAlloggiatiGuestSummary } = await import('@/queries/use-alloggiati');
  return {
    StayGuestsPanel: function SavedGuests({ bookingId, afterSave }: { bookingId: string; afterSave: () => Promise<PanelOutcome | void> }) {
      const action = usePanelAction();
      const summary = useAlloggiatiGuestSummary(bookingId);
      return <PanelFrame action={action} submitLabel="Correggi e invia" onSubmit={() => void action.run(async () => { await summary.refetch(); return afterSave(); })}><p>modulo degli ospiti</p></PanelFrame>;
    },
  };
});

const status = { bookingId: BOOKING, status: 'DaInviare', confirmationNumber: null, errorCode: null, reportedAt: null, deadlineAt: '2026-12-18T21:00:00Z', isShortStay: false, hoursUntilDeadline: 8, isOverdue: false, dataComplete: true, directSubmission: true };
const summary = { bookingId: BOOKING, status: 'DaInviare', arrivalDate: '2026-12-18', stayDays: 2, stayExceedsMaxDays: false, declaredGuests: 1, dataComplete: false, exportReady: false, missingCodeTables: [], guests: [] };

beforeEach(async () => {
  await i18n.changeLanguage('it');
  alloggiati.getStatus.mockReset().mockResolvedValue(status);
  alloggiati.getGuestSummary.mockReset().mockResolvedValueOnce(summary).mockResolvedValue({ ...summary, dataComplete: true, exportReady: true });
  alloggiati.send.mockReset();
});

it('keeps the same form while the corrected guests are being sent, and says why the portal refused them', async () => {
  let refuse: (error: Error) => void = () => {};
  alloggiati.send.mockReturnValue(new Promise((_, reject) => { refuse = reject; }));
  openPanel(workOf({ activityType: 'AlloggiatiDeadline' }, { action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: BOOKING }));
  await screen.findByText('modulo degli ospiti');
  submit();
  await vi.waitFor(() => expect(alloggiati.send).toHaveBeenCalledOnce());

  expect(screen.getByText('modulo degli ospiti')).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('panel-submit'));
  await act(async () => refuse(problem('alloggiati_send_not_accepted')));

  expect(await screen.findByTestId('panel-error')).toBeInTheDocument();
  expect(alloggiati.send).toHaveBeenCalledOnce();
});
