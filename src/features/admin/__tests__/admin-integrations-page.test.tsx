import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlatformHealthApi, type PlatformHealth } from '@/api/platform-health.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import itLocale from '@/i18n/locales/it.json';
import enLocale from '@/i18n/locales/en.json';
import { AdminIntegrationsPage } from '../admin-integrations-page';

vi.mock('@/components/layout/page-header', () => ({ PageHeader: () => null }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('../components/platform-flags-card', () => ({ FlagsCard: () => null }));

const health: PlatformHealth = {
  status: 'unhealthy',
  checks: [
    { name: 'database', status: 'healthy' },
    { name: 'email', status: 'unhealthy', description: 'Check the sender.' },
    { name: 'einvoicing', status: 'degraded', description: 'Complete invoice setup in staff settings.' },
  ],
};

function renderPage(staffConsole = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const flags = { ...DEFAULT_FEATURE_FLAGS, staffConsole, platformFiscalAutomation: true };
  client.setQueryData(['admin', 'platform-health'], health);
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
          <AdminIntegrationsPage />
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('staff integrations', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.spyOn(PlatformHealthApi, 'getReadiness').mockResolvedValue(health);
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it('covers every backend feature with a description in both languages', () => {
    for (const locale of [itLocale, enLocale]) {
      const details = locale.admin.integrations.flags.details;
      expect(Object.keys(details).sort()).toEqual(Object.keys(DEFAULT_FEATURE_FLAGS).sort());
      for (const description of Object.values(details)) expect(description.trim().length).toBeGreaterThan(15);
    }
  });

  it('offers guidance on alerts only, on demand, and rechecks without paying for a second answer', async () => {
    const guidance = vi.spyOn(PlatformHealthApi, 'guidance').mockResolvedValue({
      outcome: 'generated', summary: 'Mittente da verificare.',
      steps: ['Apri le impostazioni.', 'Controlla il dominio.'], verification: 'Il dominio è verificato.',
    });
    renderPage();
    const actions = screen.getAllByText('Come risolvere', { selector: 'button' });
    expect(actions).toHaveLength(2);
    expect(guidance).not.toHaveBeenCalled();
    fireEvent.click(actions[0]);
    const dialog = within(await screen.findByRole('dialog', { name: /Email/ }));
    expect(await dialog.findByText('Mittente da verificare.')).toBeVisible();
    expect(dialog.getByText('Controlla il dominio.').tagName).toBe('LI');
    expect(dialog.getByText('Il dominio è verificato.')).toBeVisible();
    expect(guidance).toHaveBeenCalledWith('email', 'it', expect.any(AbortSignal));
    vi.mocked(PlatformHealthApi.getReadiness).mockResolvedValue({ ...health, checks: [{ name: 'email', status: 'healthy' }] });
    fireEvent.click(dialog.getByRole('button', { name: 'Verifica di nuovo' }));
    expect(await dialog.findByText(i18n.t('admin.integrations.guidance.resolved'))).toBeVisible();
    expect(guidance).toHaveBeenCalledTimes(1);
    expect(dialog.queryByText('Mittente da verificare.')).not.toBeInTheDocument();
  });

  it('keeps provider failures local and offers a retry without exposing the error', async () => {
    const guidance = vi.spyOn(PlatformHealthApi, 'guidance').mockRejectedValueOnce(new Error('private-detail'))
      .mockResolvedValueOnce({ outcome: 'notConfigured' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Come risolvere.*Fatturazione/ }));
    const retry = await screen.findByRole('button', { name: 'Richiedi di nuovo le istruzioni' });
    expect(screen.queryByText(/private-detail/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fatturazione CasaZen' })).toHaveAttribute('href', '/app/admin/settings/invoicing');
    fireEvent.click(retry);
    expect(await screen.findByRole('link', { name: 'Apri le impostazioni IA' })).toHaveAttribute('href', '/app/admin/ai');
    expect(guidance).toHaveBeenCalledTimes(2);
  });

  it('does not advertise AI when the staff feature is off', async () => {
    renderPage(false);
    expect(await screen.findByText('Email (Resend)')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Come risolvere/ })).not.toBeInTheDocument();
  });

  it('cancels the request when the dialog is dismissed', async () => {
    const guidance = vi.spyOn(PlatformHealthApi, 'guidance').mockImplementation(() => new Promise(() => {}));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Come risolvere.*Email/ }));
    const dialog = await screen.findByRole('dialog');
    expect(await screen.findByText(i18n.t('admin.integrations.guidance.loading'), { selector: 'p' })).toBeVisible();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(guidance.mock.calls[0][2].aborted).toBe(true);
  });
});
