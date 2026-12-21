import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as api from '@/api/fiscal-documents.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import i18n from '@/i18n/config';
import { buildDemoProfile } from '@/lib/demo-profile';
import type { FiscalDocumentSdiState, SdiChannel } from '@/types';
import { DocumentSdiPanel } from '../document-sdi-panel';
import { submitVerdictOf } from '../document-model';
import { document } from './document-fixtures';

vi.mock('@/api/fiscal-documents.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/fiscal-documents.api')>();
  return { ...actual, getDocumentSdi: vi.fn(), submitDocumentSdi: vi.fn(), declareDocumentSdi: vi.fn(), getSdiChannel: vi.fn() };
});
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [{ contextKey: 'short-rent', roleKey: 'property_manager' }] }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.setConfig({ testTimeout: 30_000 });

const choiceOn: Partial<FeatureFlags> = { ...DEFAULT_FEATURE_FLAGS, sdiSubmission: true, fiscalDocumentIssuance: true, sdiChannelChoice: true };

const state = (overrides: Partial<FiscalDocumentSdiState> = {}): FiscalDocumentSdiState => ({
  documentId: 'd0000000-0000-4000-8000-000000000001',
  status: 'to_send',
  errorCode: null,
  reason: null,
  statusUpdatedAt: null,
  providerConfigured: true,
  canSubmit: true,
  canDeclare: true,
  canCorrect: false,
  ...overrides,
});

function renderPanel(flags: Partial<FeatureFlags>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(['me'], buildDemoProfile('short-stay'));
  return render(createElement(QueryClientProvider, { client }, createElement(DocumentSdiPanel, { document: document(), flags, canWrite: true, onCorrect: vi.fn() })));
}

const channelIs = (channel: SdiChannel) => vi.mocked(api.getSdiChannel).mockResolvedValue({ channel, changedAt: null, providerConfigured: true });

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

afterEach(() => cleanup());

describe('the SDI panel follows the channel the organization chose (decision of 2026-12-04)', () => {
  it('SdiPanel_AnOrgOnItsOwnChannel_HasNoSend_AndIsToldToUploadAndDeclare', async () => {
    vi.mocked(api.getDocumentSdi).mockResolvedValue(state({ providerConfigured: false }));
    channelIs('Own');
    renderPanel(choiceOn);

    const hints = await screen.findByTestId('fiscal-document-sdi-hints');
    expect(hints).toHaveTextContent(i18n.t('fiscalDocuments.sdi.hint.ownChannel'));
    expect(hints).not.toHaveTextContent(i18n.t('fiscalDocuments.sdi.hint.noChannel'));
    const actions = screen.getByTestId('fiscal-document-sdi-actions');
    expect(within(actions).queryByTestId('fiscal-document-sdi-submit')).not.toBeInTheDocument();
    expect(api.submitDocumentSdi).not.toHaveBeenCalled();
  });

  it('SdiPanel_AnOrgOnCasazensChannel_SendsAsBefore', async () => {
    vi.mocked(api.getDocumentSdi).mockResolvedValue(state());
    channelIs('CasaZen');
    renderPanel(choiceOn);

    expect(await screen.findByTestId('fiscal-document-sdi-submit')).toBeInTheDocument();
    expect(screen.queryByTestId('fiscal-document-sdi-hints')).not.toBeInTheDocument();
  });

  it('SdiPanel_WithTheChoiceOff_NeverAsksForTheChannel', async () => {
    vi.mocked(api.getDocumentSdi).mockResolvedValue(state());
    renderPanel({ ...choiceOn, sdiChannelChoice: false });

    expect(await screen.findByTestId('fiscal-document-sdi-submit')).toBeInTheDocument();
    expect(api.getSdiChannel).not.toHaveBeenCalled();
  });

  it('SubmitVerdict_OwnChannel_IsItsOwnVerdict_AndHasItsWords', () => {
    expect(submitVerdictOf({ outcome: 'OwnChannel', state: state() })).toBe('ownChannel');
    expect(i18n.exists('fiscalDocuments.sdi.verdict.ownChannel', { lng: 'it' })).toBe(true);
    expect(i18n.exists('fiscalDocuments.sdi.verdict.ownChannel', { lng: 'en' })).toBe(true);
  });
});
