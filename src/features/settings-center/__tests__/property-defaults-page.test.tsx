import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { OrgsApi } from '@/api/orgs.api';
import { expectNoAxeViolations } from '@/test/axe';
import type { OrgSettings } from '@/types';
import { PropertyDefaultsPage } from '../pages/property-defaults-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/orgs.api', () => ({ OrgsApi: { getSettings: vi.fn(), updateSettings: vi.fn() } }));

const saved: OrgSettings = {
  id: 'org-1',
  name: 'Agenzia Test',
  slug: 'agenzia-test',
  contactEmail: 'info@example.com',
  contactEmailPublic: false,
  propertyDefaults: { lateArrivalUntil: '22:00:00' },
  updatedAt: '2026-12-12T09:00:00Z',
  updatedBy: { userId: 'user-1', displayName: 'Marta R.' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><PropertyDefaultsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  vi.mocked(OrgsApi.getSettings).mockResolvedValue(saved);
  vi.mocked(OrgsApi.updateSettings).mockImplementation((payload) => Promise.resolve({ ...saved, propertyDefaults: { lateArrivalUntil: payload.defaultLateArrivalUntil ?? null } }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PropertyDefaultsPage', () => {
  it('shows the late arrival of the agency with the common save bar', async () => {
    const { container } = renderPage();
    expect(await screen.findByTestId('property-defaults-late-arrival')).toHaveValue('22:00');
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
    expect(screen.getByTestId('sheet-last-change')).toHaveTextContent('Marta R.');
    await expectNoAxeViolations(container);
  });

  it('saves the new late arrival with the agency data unchanged', async () => {
    renderPage();
    fireEvent.change(await screen.findByTestId('property-defaults-late-arrival'), { target: { value: '23:30' } });
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent(i18n.t('settingsCenter.propertyDefaults.lateArrival'));
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(OrgsApi.updateSettings).toHaveBeenCalledWith({
      name: 'Agenzia Test', slug: 'agenzia-test', contactEmail: 'info@example.com', contactEmailPublic: false, defaultLateArrivalUntil: '23:30',
    }));
  });

  it('clears the agency late arrival when emptied', async () => {
    renderPage();
    fireEvent.change(await screen.findByTestId('property-defaults-late-arrival'), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(vi.mocked(OrgsApi.updateSettings).mock.calls[0][0]).toMatchObject({ defaultLateArrivalUntil: null }));
  });
});
