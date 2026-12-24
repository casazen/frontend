import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { MessageHubMessage, MessageHubThreadDetail } from '@/types';
import { BOOKING, openPanel, submit, workOf } from './open-panel';

const hub = vi.hoisted(() => ({ getThread: vi.fn(), reply: vi.fn() }));
const queue = vi.hoisted(() => ({ getPending: vi.fn(), edit: vi.fn(), approve: vi.fn(), reject: vi.fn() }));
const bookings = vi.hoisted(() => ({ getApprovalRequests: vi.fn(), approveRequest: vi.fn(), declineRequest: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/api/message-hub.api', () => ({ messageHubApi: hub }));
vi.mock('@/api/approvalQueue.api', () => ({ approvalQueueApi: queue }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: bookings }));

const THREAD = `direct:${BOOKING}`;
const message = (over: Partial<MessageHubMessage>): MessageHubMessage => ({ id: 'm1', direction: 'Inbound', origin: 'Guest', text: 'A che ora posso entrare?', sentAt: '2026-12-18T08:00:00Z', ...over });
const refusedReply = message({ id: 'm2', direction: 'Outbound', origin: 'Assistant', text: 'Dalle 15.', deliveryState: 'Error' });

function thread(messages: MessageHubMessage[]): MessageHubThreadDetail {
  return {
    threadKey: THREAD, source: 'Direct', channel: 'Direct', kind: 'Booking', state: 'Open', unassigned: false, guestName: 'Mia Test', unreadCount: 1, needsReply: true,
    anonymized: false, allowedActions: { canReply: true }, messages, hasEarlierMessages: false,
  } as unknown as MessageHubThreadDetail;
}

const conversation = workOf({ activityType: 'MessageToReply' }, { entityType: 'Booking', entityId: BOOKING });

beforeAll(async () => { await import('../messages/reply-panel'); });

describe('«Rispondi»', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    hub.getThread.mockReset();
    hub.reply.mockReset().mockResolvedValue({ state: 'Sent' });
  });

  it('opens on the message of the guest with the cursor in the answer, and sends once', async () => {
    hub.getThread.mockResolvedValue(thread([message({})]));
    openPanel(conversation);
    expect(await screen.findByText(/A che ora posso entrare/)).toBeInTheDocument();
    const field = screen.getByLabelText('Messaggio per l\'ospite');
    await waitFor(() => expect(field).toHaveFocus());
    submit();
    expect(hub.reply).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'Dalle 15. ' } });
    submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Risposta inviata a Mia Test');
    expect(hub.reply).toHaveBeenCalledExactlyOnceWith(THREAD, 'Dalle 15.', expect.any(String));
  });

  it('offers to send again a reply that did not go out, with the same key until the text changes', async () => {
    hub.getThread.mockResolvedValue(thread([message({}), refusedReply]));
    hub.reply.mockRejectedValue(new Error('timeout'));
    openPanel(conversation);
    expect(await screen.findByTestId('reply-refused')).toHaveTextContent('La risposta dell’AI non è partita');
    expect(screen.getByText(/A che ora posso entrare/)).toBeInTheDocument();
    expect(screen.getByLabelText('Messaggio per l\'ospite')).toHaveValue('Dalle 15.');
    expect(screen.getByTestId('panel-submit')).toHaveTextContent('Invia di nuovo');
    submit();
    await screen.findByTestId('panel-error');
    submit();
    await waitFor(() => expect(hub.reply).toHaveBeenCalledTimes(2));
    expect(hub.reply.mock.calls[0]?.[2]).toBe(hub.reply.mock.calls[1]?.[2]);
    await waitFor(() => expect(screen.getByTestId('panel-submit')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Messaggio per l\'ospite'), { target: { value: 'Dalle 16.' } });
    submit();
    await waitFor(() => expect(hub.reply).toHaveBeenCalledTimes(3));
    expect(hub.reply.mock.calls[2]?.[2]).not.toBe(hub.reply.mock.calls[0]?.[2]);
    expect(screen.queryByTestId('panel-done')).not.toBeInTheDocument();
  });

  it('is not done when the channel refuses the reply', async () => {
    hub.getThread.mockResolvedValue(thread([message({})]));
    hub.reply.mockResolvedValue({ state: 'Error', errorCode: null });
    openPanel(conversation);
    fireEvent.change(await screen.findByLabelText('Messaggio per l\'ospite'), { target: { value: 'Ciao' } });
    submit();
    expect(await screen.findByTestId('panel-error')).toBeInTheDocument();
    expect(screen.getByLabelText('Messaggio per l\'ospite')).toHaveValue('Ciao');
  });

  it('never offers to send again what may already have arrived', async () => {
    hub.getThread.mockResolvedValue(thread([message({}), { ...refusedReply, deliveryState: 'ManualVerify' }]));
    openPanel(conversation);
    expect(await screen.findByTestId('reply-unverified')).toBeInTheDocument();
    expect(screen.queryByTestId('panel-submit')).not.toBeInTheDocument();
  });
});

describe('a reply to approve', () => {
  const draft = { id: 'draft', itemType: 'MessageDraft', status: 'Pending', isAiGenerated: true, contentText: 'Dalle 15.', editedContentText: null, threadKey: THREAD, originActionStatus: 'NotStarted', originActionError: null };
  const approval = workOf({ activityType: 'MessageToApprove' }, { entityType: 'ApprovalQueueItem', entityId: 'draft' });

  beforeEach(async () => {
    await i18n.changeLanguage('it');
    for (const call of Object.values(queue)) call.mockReset().mockResolvedValue({});
    hub.getThread.mockReset().mockResolvedValue(thread([message({})]));
    queue.getPending.mockResolvedValue([draft]);
  });

  it('asks why it is refused in the same panel', async () => {
    openPanel(approval);
    fireEvent.click(await screen.findByRole('button', { name: 'Rifiuta' }));
    submit();
    expect(queue.reject).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Perché la rifiuti?'), { target: { value: 'Orario sbagliato' } });
    submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('All’ospite non è arrivato nulla');
    expect(queue.reject).toHaveBeenCalledExactlyOnceWith('draft', { reason: 'Orario sbagliato' });
    expect(queue.approve).not.toHaveBeenCalled();
  });

  it('sends the text on the screen', async () => {
    openPanel(approval);
    fireEvent.change(await screen.findByLabelText('Risposta scritta dall’AI'), { target: { value: 'Dalle 16.' } });
    submit();
    await screen.findByTestId('panel-done');
    expect(queue.edit).toHaveBeenCalledExactlyOnceWith('draft', 'Dalle 16.');
    expect(queue.edit.mock.invocationCallOrder[0]).toBeLessThan(queue.approve.mock.invocationCallOrder[0] ?? 0);
  });
});

describe('a booking request', () => {
  const request = {
    id: BOOKING, guest: { firstName: 'Mia', lastName: 'Test' }, nights: 2, totalPrice: 240, currency: 'EUR', checkInDate: '2027-01-08', checkOutDate: '2027-01-10', numberOfGuests: 2,
  };

  beforeEach(async () => {
    await i18n.changeLanguage('it');
    for (const call of Object.values(bookings)) call.mockReset().mockResolvedValue(undefined);
    bookings.getApprovalRequests.mockResolvedValue([request]);
  });

  it('declines with the message written in the panel, and never accepts by mistake', async () => {
    openPanel(workOf({ taskType: 'RespondToRequest' }));
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('booking.requests.decline') }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Siamo in ristrutturazione' } });
    submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Richiesta di Mia Test rifiutata');
    expect(bookings.declineRequest).toHaveBeenCalledExactlyOnceWith(BOOKING, { message: 'Siamo in ristrutturazione' });
    expect(bookings.approveRequest).not.toHaveBeenCalled();
  });

  it('says when somebody has already answered', async () => {
    bookings.getApprovalRequests.mockResolvedValue([]);
    openPanel(workOf({ taskType: 'RespondToRequest' }));
    expect(await screen.findByText('Questa richiesta ha già una risposta o è scaduta.')).toBeInTheDocument();
    expect(screen.queryByTestId('panel-submit')).not.toBeInTheDocument();
  });
});
