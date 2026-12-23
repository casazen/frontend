import { createElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { stayJourneyApi } from '@/api/stay-journey.api';
import { addDays, todayInRome } from '@/lib/stay-dates';
import type { StayTask, StayTaskList } from '@/types/stay-journey.types';
import { StayTodoPage } from '../stay-todo-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/stay-journey.api', () => ({ stayJourneyApi: { tasks: vi.fn(), journey: vi.fn(), remindCheckIn: vi.fn() } }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('../task-panel/task-bodies', () => ({
  TaskBody: ({ type, onDone }: { type: string; onDone: () => void }) =>
    createElement('button', { type: 'button', onClick: onDone, 'data-testid': 'task-body-done' }, `decide ${type}`),
}));

const today = todayInRome();
const task = (overrides: Partial<StayTask>): StayTask => ({
  id: 'identity:b1', type: 'identity', bookingId: 'b1', bookingCode: 'TEST-24117', guestName: 'Greta Test', propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTE', arrival: today, dueAt: null, actor: 'Host', arrivalBlocked: true, text: 'Somiglianza del volto sotto la soglia', refId: null, canDecide: true,
  ...overrides,
});

const list: StayTaskList = {
  from: today, to: addDays(today, 14),
  counts: { all: 4, me: 3, guest: 1, byType: { identity: 1, checkin: 1, conflict: 1, extraRequest: 1 } },
  days: [
    { day: today, tasks: [task({}), task({ id: 'extraRequest:b1', type: 'extraRequest', arrivalBlocked: false, refId: 'r1' }), task({ id: 'conflict:b3', type: 'conflict', bookingId: 'b3', guestName: 'Priya Test', arrivalBlocked: false })] },
    { day: addDays(today, 1), tasks: [task({ id: 'checkin:b2', type: 'checkin', bookingId: 'b2', guestName: 'Noah Test', actor: 'Guest', arrivalBlocked: false })] },
  ],
};

function Where() {
  const location = useLocation();
  return createElement('output', { 'data-testid': 'where' }, location.search);
}

function renderPage(url = '/app/short-rent/activities') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(FeatureFlagsContext.Provider, { value: { flags: { ...DEFAULT_FEATURE_FLAGS, stayJourney: true }, isLoading: false } },
          createElement(MemoryRouter, { initialEntries: [url] },
            createElement(Routes, null,
              createElement(Route, { path: '/app/short-rent/activities', element: createElement('div', null, createElement(StayTodoPage), createElement(Where)) }),
            ))))),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(stayJourneyApi.tasks).mockResolvedValue(list);
  await i18n.changeLanguage('it');
});

describe('StayTodoPage', { timeout: 20000 }, () => {
  it('StayTodoPage_Tasks_GroupedByArrivalDayWithBlockedArrivalAndWhoMustAct', async () => {
    renderPage();
    const todayGroup = await screen.findByTestId('stay-todo-group-today');
    const rows = within(todayGroup).getAllByTestId('stay-todo-row');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Arrivo bloccato');
    expect(rows[0]).toHaveTextContent('Tocca a te');
    expect(within(screen.getByTestId('stay-todo-group-tomorrow')).getByTestId('stay-todo-row')).toHaveTextContent("Tocca all'ospite");
    expect(screen.getByTestId('stay-todo-who-me')).toHaveAccessibleName(/^Tocca a me.*3 elementi$/);
    expect(within(rows[2]).getByTestId('stay-todo-action')).toHaveAttribute('href', `/app/short-rent/bookings/calendar?from=${today}`);
    expect(within(rows[0]).getByTestId('stay-todo-guest')).toHaveAttribute('href', '/app/short-rent/bookings/b1');
  });

  it('StayTodoPage_Action_OpensThePanelNotTheBookingAndJKMoveAlongTheList', async () => {
    renderPage('/app/short-rent/activities?who=all');
    const rows = await screen.findAllByTestId('stay-todo-row');
    fireEvent.click(within(rows[0]).getByTestId('stay-todo-action'));
    const panel = await screen.findByTestId('stay-task-panel');
    expect(screen.getByTestId('where')).toHaveTextContent('task=identity&booking=b1');
    expect(within(panel).getByTestId('stay-task-position')).toHaveTextContent('Attività 1 di 4');
    expect(within(panel).getByTestId('stay-task-open-booking')).toHaveAttribute('href', '/app/short-rent/bookings/b1?step=identity');

    fireEvent.keyDown(window, { key: 'k' });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('task=extraRequest&booking=b1'));
    fireEvent.keyDown(window, { key: 'j' });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('task=identity&booking=b1'));
  });

  it('StayTodoPage_AfterADecision_MovesToTheNextTaskAndSaysSo', async () => {
    renderPage('/app/short-rent/activities?task=identity&booking=b1');
    await screen.findAllByTestId('stay-todo-row');
    fireEvent.click(await screen.findByTestId('task-body-done'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('task=extraRequest&booking=b1'));
    expect(screen.getByRole('status')).toHaveTextContent('Fatto. Successiva: Greta Test · Richiesta extra');
  });

  it('StayTodoPage_PeriodFromThePlanner_CanBeRemoved', async () => {
    renderPage(`/app/short-rent/activities?from=${today}&to=${addDays(today, 6)}`);
    expect(await screen.findByTestId('stay-todo-period')).toBeInTheDocument();
    expect(stayJourneyApi.tasks).toHaveBeenCalledWith({ who: 'all', from: today, to: addDays(today, 6) });
    fireEvent.click(screen.getByTestId('stay-todo-clear-period'));
    await waitFor(() => expect(screen.queryByTestId('stay-todo-period')).not.toBeInTheDocument());
  });

  it('StayTodoPage_LaterDays_AreTheNext7DaysWithoutAPeriodFilter', async () => {
    const later: StayTaskList = { ...list, days: [...list.days, { day: addDays(today, 3), tasks: [task({ id: 'checkin:b4', type: 'checkin', bookingId: 'b4', arrivalBlocked: false })] }] };
    vi.mocked(stayJourneyApi.tasks).mockResolvedValue(later);
    renderPage();
    expect(await screen.findByTestId('stay-todo-group-later')).toHaveTextContent('Prossimi 7 giorni');
  });
});
