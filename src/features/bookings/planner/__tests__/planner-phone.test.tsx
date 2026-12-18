import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { useProperties } from '@/queries/use-properties';
import { CalendarPage } from '../../calendar-page';

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { getCalendar: vi.fn(() => new Promise(() => undefined)) } }));
vi.mock('@/api/calendar-days.api', () => ({ calendarDaysApi: { getDays: vi.fn(() => new Promise(() => undefined)) } }));
vi.mock('@/api/calendar.api', () => ({ calendarApi: { getHostCalendar: vi.fn(() => new Promise(() => undefined)) } }));
vi.mock('@/queries/use-properties', () => ({ useProperties: vi.fn() }));

function renderPage(flags: Partial<typeof DEFAULT_FEATURE_FLAGS>) {
  const workspace = { hasPermission: () => true } as unknown as WorkspaceContextValue;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace}>
          <MemoryRouter initialEntries={['/app/short-rent/bookings/calendar']}>
            <CalendarPage />
          </MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

// jsdom matches no media query: the page is the one of a phone.
describe('the planner at 390 px', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(useProperties).mockReturnValue({ data: [{ id: 'p1', name: 'Casa Test' }], isLoading: false } as unknown as ReturnType<typeof useProperties>);
  });
  afterEach(cleanup);

  it('opens on the units, chooses the view from a select, keeps «Blocca date» in sight and the legend in «⋯»', async () => {
    renderPage({ plannerCompact: true });

    expect(screen.getByTestId('calendar-view-select')).toHaveValue('timeline');
    expect(screen.getByRole('option', { name: 'Per unità' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Planner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Blocca date' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByTestId('page-header-more'), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Cambia più giorni' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Blocca date' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Legenda' }));
    expect(await screen.findByTestId('planner-legend-sheet')).toHaveTextContent('Continua fuori dalla finestra');
  });

  it('keeps the month and both actions in «⋯» with the flag off', async () => {
    renderPage({});

    expect(screen.getByRole('heading', { level: 1, name: 'Calendario' })).toBeInTheDocument();
    expect(screen.queryByTestId('calendar-view-select')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mese' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(screen.getByTestId('page-header-more'), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Blocca date' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Legenda' })).not.toBeInTheDocument();
  });

  it('calls the page Planner when the menu already does, with the planner off', () => {
    renderPage({ unifiedNavigation: true });
    expect(screen.getByRole('heading', { level: 1, name: 'Planner' })).toBeInTheDocument();
  });
});

describe('the planner on a computer', () => {
  let shared: typeof window.matchMedia;
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(useProperties).mockReturnValue({ data: [{ id: 'p1', name: 'Casa Test' }], isLoading: false } as unknown as ReturnType<typeof useProperties>);
    shared = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    cleanup();
    window.matchMedia = shared;
  });

  it('names the timeline «Per unità» and puts «Vista elenco» beside the views', () => {
    renderPage({ plannerCompact: true });
    expect(screen.getByRole('button', { name: 'Per unità' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('calendar-list-view')).toHaveAttribute('href', '/app/short-rent/bookings');
    expect(screen.getByTestId('calendar-list-view')).toHaveTextContent('Vista elenco');
    expect(screen.queryByTestId('page-header-more')).not.toBeInTheDocument();
  });

  it('keeps «Timeline» and «Vista elenco» in «⋯» with the flag off', async () => {
    renderPage({});
    expect(screen.getByRole('button', { name: 'Timeline' })).toBeInTheDocument();
    expect(screen.queryByTestId('calendar-list-view')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByTestId('page-header-more'), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Vista elenco' })).toBeInTheDocument();
  });
});
