import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSupplierSettings, saveSupplierSettings } from '@/api/supplier-settings.api';
import i18n from '@/i18n/config';
import { stubViewportWidth } from '@/test/viewport';
import { AutoAcceptSection } from '../settings/auto-accept-section';
import { SupplierSettingsFrame } from '../settings/supplier-settings-frame';
import { findSupplierSettingsSection } from '../settings/supplier-settings-sections';

vi.mock('@/api/supplier-settings.api', () => ({ fetchSupplierSettings: vi.fn(), saveSupplierSettings: vi.fn() }));

const SETTINGS = { autoAcceptRegulars: false, notifyNewRequests: true, notifyDayBeforeReminder: true, notifyPayments: true, respondWithinMinutes: 120 };

function mount(path: string, child = <p>section content</p>) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <SupplierSettingsFrame>{child}</SupplierSettingsFrame>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

afterEach(() => vi.unstubAllGlobals());

describe('sections of the supplier settings', () => {
  const at = (path: string, fallback: 'risposte' | null = 'risposte') => {
    const [pathname, search = ''] = path.split('?');
    return findSupplierSettingsSection(pathname, new URLSearchParams(search), fallback)?.id;
  };

  it('keeps every address it had', () => {
    expect(at('/app/supplier/settings?tab=fatturazione')).toBe('fatturazione');
    expect(at('/app/supplier/settings?stripe_return=1')).toBe('pagamenti');
    expect(at('/app/supplier/settings')).toBe('risposte');
    expect(at('/app/supplier/settings', null)).toBeUndefined();
    expect(at('/app/supplier/profile')).toBe('profilo');
    expect(at('/app/supplier/help/ical')).toBe('calendari');
    expect(at('/app/supplier/ai')).toBe('ai');
    expect(at('/app/supplier/services')).toBeUndefined();
  });
});

describe('settings frame (board 67)', () => {
  it('draws the grouped menu beside the section on a computer', () => {
    stubViewportWidth(1440);
    mount('/app/supplier/settings?tab=pagamenti');
    const menu = screen.getByTestId('supplier-settings-menu');
    expect(within(menu).getByText('Attività')).toBeInTheDocument();
    expect(within(menu).getByText('Richieste e soldi')).toBeInTheDocument();
    expect(within(menu).getByText('Piano e sito')).toBeInTheDocument();
    expect(within(menu).getByTestId('supplier-settings-link-pagamenti')).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByTestId('supplier-settings-link-profilo')).toHaveAttribute('href', '/app/supplier/profile');
    expect(screen.getByText('section content')).toBeInTheDocument();
  });

  it('finds a section by the words of the supplier', () => {
    stubViewportWidth(1440);
    mount('/app/supplier/settings');
    fireEvent.change(screen.getByTestId('supplier-settings-search'), { target: { value: 'sdi' } });
    const results = screen.getByTestId('supplier-settings-results');
    expect(within(results).getByTestId('supplier-settings-link-fatturazione')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('supplier-settings-search'), { target: { value: 'dominio' } });
    expect(within(screen.getByTestId('supplier-settings-results')).getByTestId('supplier-settings-link-sito')).toHaveTextContent('Trovata come «dominio»');
    fireEvent.change(screen.getByTestId('supplier-settings-search'), { target: { value: 'zzzz' } });
    expect(screen.getByText('Nessuna impostazione trovata.')).toBeInTheDocument();
  });

  it('is the menu alone on a phone, and a section opens on its own with the way back', () => {
    stubViewportWidth(390);
    const { unmount } = mount('/app/supplier/settings');
    expect(screen.getByRole('heading', { level: 1, name: 'Impostazioni' })).toBeInTheDocument();
    expect(screen.queryByText('section content')).toBeNull();
    unmount();
    mount('/app/supplier/settings?tab=piano');
    expect(screen.getByText('section content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/app/supplier/settings');
  });

  it('leaves a page that is not a setting as it is', () => {
    stubViewportWidth(1440);
    mount('/app/supplier/services');
    expect(screen.queryByTestId('supplier-settings-frame')).toBeNull();
    expect(screen.getByText('section content')).toBeInTheDocument();
  });
});

describe('Risposte alle richieste with the save bar', () => {
  it('saves the choice only with «Salva», and «Annulla» brings back the saved one', async () => {
    vi.mocked(fetchSupplierSettings).mockResolvedValue(SETTINGS);
    vi.mocked(saveSupplierSettings).mockResolvedValue({ ...SETTINGS, autoAcceptRegulars: true });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AutoAcceptSection withSaveBar />
      </QueryClientProvider>,
    );
    const bar = await screen.findByTestId('supplier-settings-save-bar');
    expect(bar).toHaveTextContent('Tutto salvato');
    const toggle = screen.getByRole('switch');
    fireEvent.click(toggle);
    expect(bar).toHaveTextContent('Modifiche non salvate');
    fireEvent.click(within(bar).getByRole('button', { name: 'Annulla' }));
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(saveSupplierSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(within(screen.getByTestId('supplier-settings-save-bar')).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(saveSupplierSettings).toHaveBeenCalled());
    expect(vi.mocked(saveSupplierSettings).mock.calls[0][0]).toMatchObject({ autoAcceptRegulars: true, respondWithinMinutes: 120 });
  });
});
