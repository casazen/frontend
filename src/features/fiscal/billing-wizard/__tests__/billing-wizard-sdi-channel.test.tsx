import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as api from '@/api/fiscal-documents.api';
import i18n from '@/i18n/config';
import type { SdiChannel } from '@/types';
import { SdiStep } from '../steps/sdi-step';

vi.mock('@/api/fiscal-documents.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/fiscal-documents.api')>();
  return { ...actual, getSdiIssuers: vi.fn(), getSdiChannel: vi.fn(), saveSdiChannel: vi.fn() };
});
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ org: { name: 'TEST Casa Vacanze' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.setConfig({ testTimeout: 30_000 });

const setting = (channel: SdiChannel) => ({ channel, changedAt: null, providerConfigured: true });

function renderStep(channelChoice: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(createElement(MemoryRouter, null, createElement(QueryClientProvider, { client }, createElement(SdiStep, { agency: false, channelChoice }))));
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(api.getSdiIssuers).mockResolvedValue({ providerConfigured: true, issuers: [{ issuerProfileId: 'p1', propertyOwnerId: null, state: 'registered' }] });
});

afterEach(() => cleanup());

describe('the step «Invio allo SDI» lets the organization choose its channel (decision of 2026-12-04)', () => {
  it('SdiStep_WithTheChoiceOff_IsTheReadOfTheConnection_AndAsksNoChannel', async () => {
    renderStep(false);

    expect(await screen.findByTestId('billing-sdi-connection')).toHaveAttribute('data-connection', 'connected');
    expect(screen.queryByTestId('billing-sdi-channel-CasaZen')).not.toBeInTheDocument();
    expect(api.getSdiChannel).not.toHaveBeenCalled();
  });

  it('SdiStep_OnItsOwnChannel_SaysHowToUploadAndShowsNoRegistration', async () => {
    vi.mocked(api.getSdiChannel).mockResolvedValue(setting('Own'));
    renderStep(true);

    expect(await screen.findByTestId('billing-sdi-connection')).toHaveAttribute('data-connection', 'ownChannel');
    expect(screen.getByTestId('billing-sdi-channel-Own')).toBeChecked();
    expect(screen.queryByTestId('billing-sdi-issuers')).not.toBeInTheDocument();
  });

  it('SdiStep_ChoosingCasazen_SavesIt_AndShowsWhatTheServerSaved', async () => {
    vi.mocked(api.getSdiChannel).mockResolvedValue(setting('Own'));
    vi.mocked(api.saveSdiChannel).mockResolvedValue(setting('CasaZen'));
    renderStep(true);

    fireEvent.click(await screen.findByTestId('billing-sdi-channel-CasaZen'));

    await waitFor(() => expect(api.saveSdiChannel).toHaveBeenCalledWith('CasaZen'));
    await waitFor(() => expect(screen.getByTestId('billing-sdi-channel-CasaZen')).toBeChecked());
    expect(await screen.findByTestId('billing-sdi-connection')).toHaveAttribute('data-connection', 'connected');
    expect(toast.success).toHaveBeenCalledWith(i18n.t('billingWizard.sdi.channel.saved.CasaZen'));
  });

  it('SdiStep_ARefusedSave_LeavesTheChoiceAsItWas', async () => {
    vi.mocked(api.getSdiChannel).mockResolvedValue(setting('Own'));
    vi.mocked(api.saveSdiChannel).mockRejectedValue(new Error('refused'));
    renderStep(true);

    fireEvent.click(await screen.findByTestId('billing-sdi-channel-CasaZen'));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByTestId('billing-sdi-channel-Own')).toBeChecked();
    expect(screen.getByTestId('billing-sdi-channel-CasaZen')).not.toBeChecked();
  });
});
