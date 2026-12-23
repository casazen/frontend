import { createElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { checkinQueueApi } from '@/api/checkin-queue.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import { verificationApi } from '@/api/verification.api';
import { bookingsApi } from '@/api/bookings.api';
import { addDays, todayInRome } from '@/lib/stay-dates';
import type { CheckinQueue, CheckinQueueItem } from '@/types/checkin-queue.types';
import { CheckinQueuePage } from '../checkin-queue-page';
import { cardKindOf, queueFilterOf, taskTypeOf } from '../checkin-queue-model';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/checkin-queue.api', () => ({ checkinQueueApi: { list: vi.fn() } }));
vi.mock('@/api/stay-journey.api', () => ({ stayJourneyApi: { remindCheckIn: vi.fn(), tasks: vi.fn(), journey: vi.fn() } }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Test' }] }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/hooks/use-commercial-profile', () => ({ useCommercialModule: () => true }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('@/features/stay-journey/task-panel/task-bodies', () => ({
  TaskBody: ({ type }: { type: string }) => createElement('p', { 'data-testid': 'task-body' }, type),
}));

const today = todayInRome();
const item = (overrides: Partial<CheckinQueueItem>): CheckinQueueItem => ({
  bookingId: 'b1', bookingCode: 'TEST-24117', guestName: 'Greta Test', guestsExpected: 3, guestsCompleted: 1, propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTE', arrival: today, departure: addDays(today, 3), arrivalAt: `${today}T16:30:00Z`, decideBy: `${today}T15:30:00Z`, arrivalBlocked: true,
  steps: [
    { key: 'checkin', label: 'Check-in', state: 'GuestTurn', text: '1 di 3' },
    { key: 'identity', label: 'Identità', state: 'YourTurn', text: 'da verificare' },
    { key: 'alloggiati', label: 'Alloggiati', state: 'Waiting', text: 'attende i dati' },
    { key: 'accessCode', label: 'Codice', state: 'Waiting', text: "dopo l'identità" },
  ],
  nextReminderAt: null, lastReminderAt: null,
  ...overrides,
});

const queue = (items: CheckinQueueItem[]): CheckinQueue => ({ counts: { toVerify: 1, awaitingGuest: 2, ready: 6, closed: 1 }, items, page: 1, pageSize: 50, totalCount: items.length });

function Where() {
  return createElement('output', { 'data-testid': 'where' }, useLocation().search);
}

function renderPage(url = '/app/short-rent/check-ins') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(FeatureFlagsContext.Provider, { value: { flags: { ...DEFAULT_FEATURE_FLAGS, checkinQueue: true, stayJourney: true }, isLoading: false } },
          createElement(MemoryRouter, { initialEntries: [url] },
            createElement(Routes, null,
              createElement(Route, { path: '/app/short-rent/check-ins', element: createElement('div', null, createElement(CheckinQueuePage), createElement(Where)) }),
            ))))),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
});

describe('CheckinQueuePage', { timeout: 20000 }, () => {
  it('CheckinQueuePage_ToVerify_ShowsCountsStepsWithTextAndOpensTheCaseInThePanel', async () => {
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([item({ caseKind: 'Verification', caseReason: { code: 'document_unreadable', text: 'Documento poco leggibile' } })]));
    renderPage();

    const card = await screen.findByTestId('checkin-queue-card');
    expect(within(card).getByTestId('checkin-queue-reason')).toHaveTextContent('Motivo: Documento poco leggibile');
    expect(screen.getByTestId('checkin-queue-filter-toVerify')).toHaveAccessibleName(/^Da verificare.*1 elemento$/);
    expect(screen.getByTestId('checkin-queue-filter-toVerify')).toHaveAttribute('aria-pressed', 'true');
    expect(card).toHaveTextContent('Verifica dell\'identità');
    expect(card).toHaveTextContent('Arrivo bloccato');
    expect(within(card).getByTestId('checkin-step-identity')).toHaveTextContent('Identità · da verificare');
    expect(within(card).getByTestId('checkin-step-accessCode')).toHaveTextContent("Codice · dopo l'identità");
    expect(checkinQueueApi.list).toHaveBeenCalledWith('toVerify', { from: today, to: addDays(today, 6) });

    fireEvent.click(within(card).getByTestId('checkin-queue-open'));
    expect(await screen.findByTestId('stay-task-panel')).toHaveAttribute('data-task', 'identity');
    expect(screen.getByTestId('where')).toHaveTextContent('task=identity&booking=b1');
  });

  it('CheckinQueuePage_AwaitingGuest_OffersTheReminderAndSaysWhenTheNextOneLeaves', async () => {
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([item({ arrivalBlocked: false, guestsCompleted: 0, nextReminderAt: `${addDays(today, 1)}T09:00:00Z` })]));
    vi.mocked(stayJourneyApi.remindCheckIn).mockResolvedValue({ sentAt: `${today}T10:00:00Z`, nextAutomaticReminderAt: null });
    renderPage('/app/short-rent/check-ins?filter=awaitingGuest');

    const card = await screen.findByTestId('checkin-queue-card');
    expect(card).toHaveTextContent('Check-in online non iniziato');
    expect(card).toHaveTextContent("Aspetta l'ospite");
    expect(within(card).getByTestId('checkin-queue-reminders')).toHaveTextContent('Il prossimo parte');
    fireEvent.click(within(card).getByTestId('checkin-queue-remind'));
    await waitFor(() => expect(stayJourneyApi.remindCheckIn).toHaveBeenCalledWith('b1'));
  });

  it('CheckinQueuePage_LinkOfTheNotification_OpensTheCheckInTaskOfThatBooking', async () => {
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([]));
    renderPage('/app/short-rent/check-ins?booking=b7');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('booking=b7&task=checkin'));
    expect(await screen.findByTestId('stay-task-panel')).toHaveAttribute('data-task', 'checkin');
  });
});

describe('checkin queue model', () => {
  it('queueFilterOf_Unknown_IsToVerify', () => {
    expect(queueFilterOf('nope')).toBe('toVerify');
    expect(queueFilterOf('closed')).toBe('closed');
  });

  it('cardKindOf_PhotoAwaited_IsANewPhotoAndOpensTheCase', () => {
    const photo = item({ steps: [{ key: 'checkin', label: 'Check-in', state: 'Done', text: '2 di 2' }, { key: 'identity', label: 'Identità', state: 'GuestTurn', text: 'nuova foto chiesta' }] });
    expect(cardKindOf(photo, 'awaitingGuest')).toBe('newPhoto');
    expect(taskTypeOf(photo, 'awaitingGuest')).toBe('identity');
    expect(taskTypeOf(item({}), 'awaitingGuest')).toBe('checkin');
  });

  it('cardKindOf_ManualApproval_IsTheManualApprovalCaseOfTheIdentity', () => {
    const manual = item({ caseKind: 'ManualApproval' });
    expect(cardKindOf(manual, 'toVerify')).toBe('manualApproval');
    expect(taskTypeOf(manual, 'toVerify')).toBe('identity');
    expect(cardKindOf(item({ caseKind: 'Verification' }), 'toVerify')).toBe('identity');
  });
});

describe('CheckinQueueCard inline actions', { timeout: 20000 }, () => {
  it('CheckinQueueCard_ToVerify_AsksTheGuestForANewPhoto', async () => {
    const ask = vi.spyOn(verificationApi, 'requestNewPhoto').mockResolvedValue({ channels: [] } as never);
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([item({ caseKind: 'Verification' })]));
    renderPage();

    const card = await screen.findByTestId('checkin-queue-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Chiedi nuova foto' }));
    await waitFor(() => expect(ask).toHaveBeenCalledWith('b1'));
    expect(within(card).queryByTestId('checkin-queue-resend-link')).not.toBeInTheDocument();
  });

  it('CheckinQueueCard_NewPhotoAwaited_SendsTheLinkAgain', async () => {
    const resend = vi.spyOn(bookingsApi, 'resendCheckInLink').mockResolvedValue({} as never);
    const photo = item({
      arrivalBlocked: false, caseKind: 'PhotoRequested',
      steps: [{ key: 'checkin', label: 'Check-in', state: 'Done', text: '2 di 2' }, { key: 'identity', label: 'Identità', state: 'GuestTurn', text: 'nuova foto chiesta' }],
    });
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([photo]));
    renderPage('/app/short-rent/check-ins?filter=awaitingGuest');

    const card = await screen.findByTestId('checkin-queue-card');
    expect(within(card).getByTestId('checkin-queue-open')).toHaveTextContent('Apri la verifica');
    fireEvent.click(within(card).getByRole('button', { name: 'Invia di nuovo il link' }));
    await waitFor(() => expect(resend).toHaveBeenCalledWith('b1'));
    expect(within(card).queryByTestId('checkin-queue-new-photo')).not.toBeInTheDocument();
  });

  it('CheckinQueuePage_Side_SendsToProfileNotifications', async () => {
    vi.mocked(checkinQueueApi.list).mockResolvedValue(queue([]));
    renderPage();
    expect(await screen.findByRole('link', { name: 'Cambia in Profilo › Notifiche' })).toHaveAttribute('href', '/app/short-rent/profile/notifications');
  });
});
