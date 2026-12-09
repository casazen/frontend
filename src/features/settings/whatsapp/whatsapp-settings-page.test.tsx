import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import i18n from '@/i18n/config';
import { whatsAppSettingsApi, type WhatsAppNumberSetting } from '@/api/whatsapp-settings.api';
import { WhatsAppSettingsPage } from './whatsapp-settings-page';

vi.mock('@/api/whatsapp-settings.api', () => ({ whatsAppSettingsApi: { list: vi.fn(), save: vi.fn(), verify: vi.fn(), disconnect: vi.fn() } }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

async function openPage() {
  await i18n.changeLanguage('it');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<MemoryRouter><QueryClientProvider client={client}><WhatsAppSettingsPage /></QueryClientProvider></MemoryRouter>);
}

it('connects a number, explains a rejected check and lets an admin verify and disconnect', async () => {
  const item: WhatsAppNumberSetting = { id: '123', businessAccountId: '456', openingTemplate: 'welcome', languageCode: 'it',
    connected: true, displayNumber: '+39 0001', revision: 'rev', verifiedAt: '2026-12-03T12:00:00Z' };
  let numbers: WhatsAppNumberSetting[] = [];
  vi.mocked(whatsAppSettingsApi.list).mockImplementation(async () => ({ ready: true, numbers }));
  vi.mocked(whatsAppSettingsApi.save).mockRejectedValueOnce(new Error('whatsapp_setup_permissions'))
    .mockImplementation(async () => { numbers = [item]; });
  await openPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Collega numero' }));
  const form = within(screen.getByRole('dialog'));
  for (const [label, value] of [['Phone Number ID', '123'], ['ID account WhatsApp (WABA)', '456'],
    ['Token dell’utente di sistema', 'token-test'], ['Nome del modello di apertura', 'welcome']]) {
    fireEvent.change(form.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(form.getByRole('button', { name: 'Verifica e collega' }));
  expect(await form.findByRole('alert')).toHaveTextContent('whatsapp_business_management');
  fireEvent.click(form.getByRole('button', { name: 'Verifica e collega' }));
  await screen.findByText(item.displayNumber);
  expect(whatsAppSettingsApi.save).toHaveBeenLastCalledWith('123', { businessAccountId: '456', openingTemplate: 'welcome', languageCode: 'it', accessToken: 'token-test', revision: null });
  expect(screen.queryByLabelText('Token dell’utente di sistema')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Verifica con Meta' }));
  await screen.findByText('Meta ha confermato la configurazione di +39 0001.');
  fireEvent.click(screen.getByRole('button', { name: 'Scollega' }));
  expect(whatsAppSettingsApi.disconnect).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Scollega' }));
  await screen.findByText('Il numero +39 0001 è stato scollegato.');
  expect(whatsAppSettingsApi.disconnect).toHaveBeenCalledWith(item);
});

it('explains a missing server setup before accepting any credentials', async () => {
  vi.mocked(whatsAppSettingsApi.list).mockResolvedValue({ ready: false, numbers: [] });
  await openPage();
  expect(await screen.findByRole('button', { name: 'Collega numero' })).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('configurare l’app Meta');
});
