import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/config';
import { AdminApi } from '@/api/admin.api';
import { AdminDemoPage } from '../admin-demo-page';

vi.mock('@/api/admin.api', () => ({
  AdminApi: {
    getDemoStatus: vi.fn(),
    listDemoOrgs: vi.fn(),
    setDemoEnabled: vi.fn(),
    applyDemoCompliance: vi.fn(),
    addDemoVerification: vi.fn(),
    resetDemoShowcase: vi.fn(),
  },
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));

const status = {
  available: true,
  enabled: true,
  templateVersion: '2026-10-12.1',
  lastResetAt: null,
  showcaseProperties: 0,
  scenarios: ['short-stay-published-lombardia'],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(AdminDemoPage) as ReactNode));
}

describe('AdminDemoPage', () => {
  beforeEach(() => {
    vi.mocked(AdminApi.getDemoStatus).mockResolvedValue(status);
    vi.mocked(AdminApi.listDemoOrgs).mockResolvedValue([
      { id: 'org-1', name: 'Luca La Malfa', slug: 'luca' },
    ]);
    vi.mocked(AdminApi.applyDemoCompliance).mockResolvedValue({
      propertiesSeen: 4,
      published: 4,
      alreadyComplete: 0,
      filled: 4,
    });
  });

  it('fills test compliance for the chosen organization', async () => {
    renderPage();

    expect(await screen.findByRole('option', { name: /Luca La Malfa/ })).toBeInTheDocument();
    expect(screen.getByText(status.scenarios[0])).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Organizzazione' }), { target: { value: 'org-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Completa conformità di test' }));

    expect(await screen.findByText('Pubblicati 4 annunci. Dati di test scritti su 4.')).toBeInTheDocument();
    expect(AdminApi.applyDemoCompliance).toHaveBeenCalledWith('org-1');
  });

  it('creates a verification with check-in photos and says where it is', async () => {
    vi.mocked(AdminApi.addDemoVerification).mockResolvedValue({
      status: 'created',
      bookingId: 'booking-1',
      propertyName: 'LARIO SUITE',
      checkInDate: '2026-12-26T00:00:00Z',
    });
    renderPage();
    await screen.findByRole('option', { name: /Luca La Malfa/ });
    fireEvent.change(screen.getByRole('combobox', { name: 'Organizzazione' }), { target: { value: 'org-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crea una verifica con foto da validare' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Verifica da validare creata: LARIO SUITE, arrivo il 26 dicembre 2026.');
    expect(AdminApi.addDemoVerification).toHaveBeenCalledWith('org-1');
  });

  it.each([
    ['no_stay', 'Nessun soggiorno adatto'],
    ['photos_off', 'Il banco di verifica è spento'],
  ] as const)('explains why no verification was created (%s)', async (outcome, message) => {
    vi.mocked(AdminApi.addDemoVerification).mockResolvedValue({
      status: outcome,
      bookingId: null,
      propertyName: null,
      checkInDate: null,
    });
    renderPage();
    await screen.findByRole('option', { name: /Luca La Malfa/ });
    fireEvent.change(screen.getByRole('combobox', { name: 'Organizzazione' }), { target: { value: 'org-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crea una verifica con foto da validare' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('asks for RESET before rebuilding the showcase', async () => {
    renderPage();
    expect(await screen.findByRole('option', { name: /Luca La Malfa/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Organizzazione' }), { target: { value: 'org-1' } });
    const confirm = screen.getByTestId('demo-reset-confirm');
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('RESET'), { target: { value: 'RESET' } });
    expect(confirm).toBeEnabled();
  });
});

it('requires a fresh confirmation for a reset after cancelling or choosing another organization', async () => {
  vi.mocked(AdminApi.getDemoStatus).mockResolvedValue(status);
  vi.mocked(AdminApi.listDemoOrgs).mockResolvedValue([{ id: 'org-1', name: 'Test', slug: 'test' }, { id: 'org-2', name: 'Aurora', slug: 'aurora' }]);
  renderPage();
  await screen.findByRole('option', { name: /Aurora/ });
  const choose = (id: string) => fireEvent.change(screen.getByRole('combobox', { name: 'Organizzazione' }), { target: { value: id } });
  const confirm = screen.getByTestId('demo-reset-confirm');
  const type = () => fireEvent.change(screen.getByPlaceholderText('RESET'), { target: { value: 'RESET' } });
  choose('org-2');
  expect(screen.getByTestId('demo-reset')).toHaveTextContent('Aurora (aurora)');
  type();
  fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
  expect(confirm).toBeDisabled();
  type();
  expect(confirm).toBeEnabled();
  choose('org-1');
  expect(confirm).toBeDisabled();
  expect(AdminApi.resetDemoShowcase).not.toHaveBeenCalled();
});
