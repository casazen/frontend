import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { assistantSettingsApi } from '@/api/assistant-settings.api';
import { propertiesApi } from '@/api/properties.api';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import type { Property } from '@/types';
import type { AssistantKnowledgeView, AssistantRules, KnowledgeConflict, PropertyAssistantSettings } from '@/types/assistant-settings.types';
import { AssistantSettingsPage } from '../assistant-settings-page';

const state = vi.hoisted(() => ({ flags: { assistantAutoSend: true, assistantHouseGuideKnowledge: true } as Record<string, boolean> }));

vi.mock('@/api/assistant-settings.api', () => ({
  assistantSettingsApi: {
    getRules: vi.fn(),
    saveRules: vi.fn(),
    getPropertySettings: vi.fn(),
    savePropertySettings: vi.fn(),
    deletePropertySettings: vi.fn(),
    getKnowledge: vi.fn(),
    resolveConflict: vi.fn(),
    listOrganizationEntries: vi.fn(),
    getSituations: vi.fn(),
    getPropertySituations: vi.fn(),
  },
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: state.flags, isLoading: false }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const RULES: AssistantRules = {
  enabled: true,
  tone: 'Friendly',
  languages: ['it', 'en'],
  signature: 'Sofia',
  hoursFrom: null,
  hoursTo: null,
  allowedTopics: [],
  forbiddenTopics: [],
  confidenceThreshold: 0.85,
  autoSend: false,
  instructionVersion: 3,
};

const NO_EXCEPTIONS: PropertyAssistantSettings = {
  propertyId: 'p1',
  enabled: null,
  tone: null,
  signature: null,
  hoursFrom: null,
  hoursTo: null,
  confidenceThreshold: null,
  forbiddenTopics: null,
  autoSend: null,
  updatedAt: null,
};

const CHECK_IN: KnowledgeConflict = {
  code: 'check_in_time',
  topic: 'CheckIn',
  listingField: 'checkInWindow',
  listingValue: '15:00',
  guideField: 'checkInHours',
  guideValue: 'Arrivo dalle 14:00 alle 20:00',
  guideProposal: 'Arrivo dalle 15:00 alle 20:00',
  listingProposal: '14:00:00',
};

const PARKING: KnowledgeConflict = {
  code: 'parking_cost',
  topic: 'Parking',
  listingField: 'amenities',
  listingValue: 'FreeParking',
  guideField: 'parking',
  guideValue: 'Parcheggio a pagamento, 15 euro al giorno',
  guideProposal: null,
  listingProposal: null,
};

const KNOWLEDGE: AssistantKnowledgeView = {
  propertyId: 'p1',
  language: 'it',
  facts: [{ topic: 'CheckIn', text: 'Dalle 15:00 alle 20:00.', sourceField: 'checkInWindow' }],
  entries: [],
  topicsWithoutData: [],
  guideFacts: [{ topic: 'CheckIn', text: 'Orari di check-in (guida della casa): Arrivo dalle 14:00 alle 20:00', sourceField: 'guide.checkInHours' }],
  conflicts: [CHECK_IN, PARKING],
};

function renderPage(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/app/short-rent/settings/assistant" element={<AssistantSettingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const PROPERTY_URL = '/app/short-rent/settings/assistant?tab=properties&propertyId=p1';

describe('the automatic send and the sources of the assistant', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    state.flags = { assistantAutoSend: true, assistantHouseGuideKnowledge: true };
    vi.mocked(assistantSettingsApi.getRules).mockResolvedValue(RULES);
    vi.mocked(assistantSettingsApi.getPropertySettings).mockResolvedValue(NO_EXCEPTIONS);
    vi.mocked(assistantSettingsApi.getKnowledge).mockResolvedValue(KNOWLEDGE);
    vi.mocked(assistantSettingsApi.getSituations).mockResolvedValue([]);
    vi.mocked(assistantSettingsApi.getPropertySituations).mockResolvedValue([]);
    vi.mocked(propertiesApi.getAll).mockResolvedValue([{ id: 'p1', name: 'Casa Mare' }] as Property[]);
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  it('rulesForm_AutoSendOn_SavesTheSwitchAndTheThresholdInPercent', async () => {
    vi.mocked(assistantSettingsApi.saveRules).mockResolvedValue({ ...RULES, autoSend: true, confidenceThreshold: 0.92 });
    renderPage('/app/short-rent/settings/assistant');

    expect(await screen.findByTestId('assistant-threshold')).toHaveValue(85);
    expect(screen.getByTestId('assistant-settings-drafts-only')).toHaveTextContent('soglia');
    fireEvent.click(screen.getByTestId('assistant-auto-send-switch'));
    expect(screen.getByTestId('assistant-auto-send-limits')).toHaveTextContent('messaggi urgenti');
    fireEvent.change(screen.getByTestId('assistant-threshold'), { target: { value: '92' } });
    fireEvent.click(screen.getByTestId('assistant-rules-save'));

    await waitFor(() =>
      expect(assistantSettingsApi.saveRules).toHaveBeenCalledWith(expect.objectContaining({ autoSend: true, confidenceThreshold: 0.92 })),
    );
  });

  it('rulesForm_ThresholdOutOfRange_IsSaidAndNothingIsSaved', async () => {
    renderPage('/app/short-rent/settings/assistant');

    fireEvent.change(await screen.findByTestId('assistant-threshold'), { target: { value: '30' } });
    fireEvent.click(screen.getByTestId('assistant-rules-save'));

    expect(await screen.findByText('Scrivi un numero intero da 50 a 99.')).toBeInTheDocument();
    expect(assistantSettingsApi.saveRules).not.toHaveBeenCalled();
  });

  it('rulesForm_FlagOff_HidesTheAutoSendAndSendsBackWhatItRead', async () => {
    state.flags = {};
    vi.mocked(assistantSettingsApi.getRules).mockResolvedValue({ ...RULES, autoSend: true, confidenceThreshold: 0.9 });
    vi.mocked(assistantSettingsApi.saveRules).mockResolvedValue(RULES);
    renderPage('/app/short-rent/settings/assistant');

    fireEvent.change(await screen.findByTestId('assistant-signature'), { target: { value: 'Sofia e Luca' } });
    expect(screen.queryByTestId('assistant-auto-send')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('assistant-rules-save'));

    await waitFor(() =>
      expect(assistantSettingsApi.saveRules).toHaveBeenCalledWith(expect.objectContaining({ autoSend: true, confidenceThreshold: 0.9 })),
    );
  });

  it('propertyPanel_AutoSendOnWhileTheOrganizationIsOff_WarnsAsksAndSavesItsOwnThreshold', async () => {
    vi.mocked(assistantSettingsApi.savePropertySettings).mockResolvedValue(NO_EXCEPTIONS);
    renderPage(PROPERTY_URL);

    fireEvent.change(await screen.findByTestId('assistant-property-auto-send-select'), { target: { value: 'on' } });
    expect(screen.getByTestId('assistant-relaxed-auto-send')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('assistant-threshold-own'));
    fireEvent.change(screen.getByTestId('assistant-property-threshold-input'), { target: { value: '95' } });
    fireEvent.click(screen.getByTestId('assistant-property-save'));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('senza approvazione');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salva comunque' }));

    await waitFor(() =>
      expect(assistantSettingsApi.savePropertySettings).toHaveBeenCalledWith('p1', expect.objectContaining({ autoSend: true, confidenceThreshold: 0.95 })),
    );
  });

  it('propertyPanel_AutoSendOffForTheProperty_LoosensNothingAndSavesWithoutAsking', async () => {
    vi.mocked(assistantSettingsApi.getRules).mockResolvedValue({ ...RULES, autoSend: true });
    vi.mocked(assistantSettingsApi.savePropertySettings).mockResolvedValue(NO_EXCEPTIONS);
    renderPage(PROPERTY_URL);

    fireEvent.change(await screen.findByTestId('assistant-property-auto-send-select'), { target: { value: 'off' } });
    fireEvent.click(screen.getByTestId('assistant-property-save'));

    await waitFor(() =>
      expect(assistantSettingsApi.savePropertySettings).toHaveBeenCalledWith('p1', expect.objectContaining({ autoSend: false, confidenceThreshold: null })),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('knowledge_SourcesThatDisagree_AreShownWithBothValuesAndTheHostChoosesTheRightOne', async () => {
    vi.mocked(assistantSettingsApi.resolveConflict).mockResolvedValue([PARKING]);
    renderPage(PROPERTY_URL);

    const conflicts = await screen.findAllByTestId('assistant-conflict');
    expect(conflicts).toHaveLength(2);
    expect(within(conflicts[0]).getByTestId('assistant-conflict-listing')).toHaveTextContent('15:00');
    expect(within(conflicts[0]).getByTestId('assistant-conflict-guide')).toHaveTextContent('Arrivo dalle 14:00 alle 20:00');
    expect(conflicts[0]).toHaveTextContent('Qual è l’informazione giusta?');
    expect(within(conflicts[0]).getByTestId('assistant-conflict-keep-guide')).toHaveTextContent('nell’annuncio scrivo 14:00');
    fireEvent.click(within(conflicts[0]).getByTestId('assistant-conflict-keep-listing'));

    await waitFor(() => expect(assistantSettingsApi.resolveConflict).toHaveBeenCalledWith('p1', 'check_in_time', 'Listing'));
  });

  it('knowledge_AConflictWithoutProposal_LeadsToWhereEachValueIsFixed', async () => {
    renderPage(PROPERTY_URL);

    const parking = (await screen.findAllByTestId('assistant-conflict')).find((item) => item.dataset.code === 'parking_cost')!;
    expect(within(parking).getByTestId('assistant-conflict-listing')).toHaveTextContent('Parcheggio gratuito');
    expect(within(parking).queryByTestId('assistant-conflict-keep-listing')).not.toBeInTheDocument();
    expect(within(parking).getByRole('link', { name: 'Correggi la guida della casa' })).toHaveAttribute('href', '/app/short-rent/settings/house-guide?propertyId=p1&field=parking');
    expect(within(parking).getByRole('link', { name: 'Correggi l’annuncio' })).toHaveAttribute('href', '/app/short-rent/properties/p1/edit');
  });

  it('knowledge_ShowsWhatTheGuideSaysWithALinkToTheGuideOfTheProperty', async () => {
    const { container } = renderPage(PROPERTY_URL);

    expect(await screen.findByTestId('assistant-guide-fact')).toHaveTextContent('Arrivo dalle 14:00');
    expect(within(screen.getByTestId('assistant-guide-facts')).getByRole('link', { name: 'Modifica la guida della casa' })).toHaveAttribute(
      'href',
      '/app/short-rent/settings/house-guide?propertyId=p1',
    );
    await expectNoAxeViolations(container);
  });
});
