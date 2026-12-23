import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { AdminSeoApi } from '@/api/admin-seo.api';
import type { SeoPageAdmin, SeoPageAdminDetail, SeoPagesPagedResult } from '@/types/seo.types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { SeoDashboardPage } from '../seo-dashboard-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/admin-seo.api', () => ({
  AdminSeoApi: {
    getSearchConsole: vi.fn(),
    listPages: vi.fn(),
    getPage: vi.fn(),
    generatePages: vi.fn(),
    approveRevision: vi.fn(),
    withdrawPage: vi.fn(),
    getBudget: vi.fn(),
    getAiSettings: vi.fn(),
    updateAiSettings: vi.fn(),
    saveDraft: vi.fn(),
    listComuni: vi.fn(),
    getTopComuni: vi.fn(),
  },
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, action }: { title: string; action?: ReactNode }) =>
    createElement('div', null, createElement('h1', null, title), action),
}));

const como: SeoPageAdmin = {
  id: 'page-como',
  slug: 'affitti-brevi/lombardia/como',
  comuneCode: '013075',
  comuneName: 'Como',
  regionCode: 'LOM',
  regionSlug: 'lombardia',
  pageType: 'ComplianceGuide',
  title: 'Affitti brevi a Como: CIN e tassa di soggiorno',
  legalReviewStatus: 'Draft',
  publishedAt: '2026-09-01T08:00:00Z',
  lastRefreshedAt: '2026-09-20T08:00:00Z',
  latestRevision: {
    id: 'rev-2',
    generatedAt: '2026-09-20T08:00:00Z',
    aiModelTier: 'Economy',
    promptTokens: 900,
    sourceDataVersion: 'v2',
    contentStatus: 'Generated',
    promptVersion: 'seo-it-2026-09-v1',
  },
  publishedRevisionId: 'rev-1',
  isPublished: true,
  hasPendingRevision: true,
  counselRequired: true,
  publicPath: '/p/affitti-brevi/lombardia/como',
  publicUrl: 'https://public.example.test/p/affitti-brevi/lombardia/como',
  lastReviewEvent: null,
};

const roma: SeoPageAdmin = {
  ...como,
  id: 'page-roma',
  slug: 'affitti-brevi/lazio/roma',
  comuneCode: '058091',
  comuneName: 'Roma',
  regionSlug: 'lazio',
  title: 'Affitti brevi a Roma',
  publishedAt: null,
  latestRevision: { ...como.latestRevision!, id: 'rev-roma', contentStatus: 'AiProviderNotConfigured' },
  publishedRevisionId: null,
  isPublished: false,
  hasPendingRevision: true,
  publicPath: '/p/affitti-brevi/lazio/roma',
  publicUrl: null,
};

function pagesResult(items: SeoPageAdmin[], totalCount = items.length, page = 1): SeoPagesPagedResult {
  return { items, totalCount, page, pageSize: 20 };
}

const comoDetail: SeoPageAdminDetail = {
  page: como,
  pendingRevision: {
    id: 'rev-2',
    generatedAt: '2026-09-20T08:00:00Z',
    contentStatus: 'Generated',
    promptVersion: 'seo-it-2026-09-v1',
    sourceDataVersion: 'v2',
    bodyHtml: '<h2>CIN</h2><p>Nuovo testo della guida</p><img src="x" onerror="alert(1)"><script>alert(1)</script>',
  },
  publishedRevision: {
    id: 'rev-1',
    generatedAt: '2026-09-01T08:00:00Z',
    contentStatus: 'Generated',
    promptVersion: null,
    sourceDataVersion: 'v1',
    bodyHtml: '<p>Vecchio testo approvato</p>',
  },
  reviewHistory: [
    {
      action: 'Approved',
      revisionId: 'rev-1',
      actorUserId: 'auth0|legale',
      occurredAt: '2026-09-01T08:00:00Z',
      counselApproved: true,
      note: 'Parere n. 7',
    },
  ],
};

function problemError(status: number, data: object): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { status, ...data },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, createElement(SeoDashboardPage))),
  );
}

function dialog() {
  return within(screen.getByRole('dialog'));
}

describe('SeoDashboardPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(AdminSeoApi.listPages).mockResolvedValue(pagesResult([como, roma]));
    vi.mocked(AdminSeoApi.getSearchConsole).mockResolvedValue({ state: "disconnected", pages: [], windows: [], updatedAt: null, attemptedAt: null, origin: null });
    vi.mocked(AdminSeoApi.getAiSettings).mockResolvedValue({
      provider: 'Stub',
      externalActive: false,
      apiKeyConfigured: false,
      apiKeyHint: null,
      model: 'deepseek-v4-flash',
      baseUrl: 'https://api.deepseek.com',
      source: 'environment',
      hasStoredKey: false,
    });
    vi.mocked(AdminSeoApi.getBudget).mockResolvedValue({
      monthlyTokenCap: 500000,
      tokensUsedThisMonth: 1200,
      lastResetAt: '2026-09-01T00:00:00Z',
    });
    vi.mocked(AdminSeoApi.listComuni).mockResolvedValue([]);
    vi.mocked(AdminSeoApi.getTopComuni).mockResolvedValue({
      days: 30,
      from: '2026-09-01T00:00:00Z',
      to: '2026-10-01T00:00:00Z',
      retentionDays: 90,
      items: [{ comuneCode: '013075', comuneName: 'Como', ctaClicks: 5, signupStarts: 2, signups: 1 }],
    });
    vi.mocked(AdminSeoApi.getPage).mockResolvedValue(comoDetail);
  });

  it('render_Pages_ShowsPublicationAndContentStateWithoutApproveAll', async () => {
    renderPage();

    expect(await screen.findByTestId('seo-publication-page-como')).toHaveTextContent(
      'Pubblicata · nuova revisione da approvare',
    );
    expect(screen.getByTestId('seo-publication-page-roma')).toHaveTextContent('Non pubblicata');
    expect(screen.getByTestId('seo-publication-page-roma').closest('tr')).toHaveTextContent(
      'Contenuto non generato: provider AI non configurato',
    );
    expect(within(screen.getByTestId('seo-review-page-como').closest('table')!).getAllByText('Guida adempimenti')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /approva tutte/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('seo-open-public-page-como')).toHaveAttribute('href', como.publicUrl);
    expect(screen.getByTestId('seo-withdraw-page-como')).toBeInTheDocument();
    expect(screen.queryByTestId('seo-open-public-page-roma')).not.toBeInTheDocument();
    expect(screen.queryByTestId('seo-withdraw-page-roma')).not.toBeInTheDocument();
  });

  it('render_TopComuniWidget_IsOnTheDashboardAndItsFailureDoesNotHideThePages', async () => {
    vi.mocked(AdminSeoApi.getTopComuni).mockRejectedValue(problemError(500, {}));
    renderPage();

    expect(await screen.findByTestId('seo-top-comuni-error')).toBeInTheDocument();
    expect(await screen.findByTestId('seo-review-page-como')).toBeInTheDocument();
  });

  it('pagination_NextPage_AsksTheServerForTheSecondPage', async () => {
    vi.mocked(AdminSeoApi.listPages).mockResolvedValue(pagesResult([como, roma], 45));
    renderPage();

    expect(await screen.findByTestId('list-pagination')).toHaveTextContent('Pagina 1 di 3 · 45 pagine');
    fireEvent.click(screen.getByRole('button', { name: /Successiva/ }));

    await waitFor(() => expect(AdminSeoApi.listPages).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 }));
    expect(await screen.findByTestId('list-pagination')).toHaveTextContent('Pagina 2 di 3');
  });

  it('filter_ToReview_AsksDraftPagesFromTheFirstPage', async () => {
    renderPage();
    await screen.findByTestId('seo-review-page-como');

    fireEvent.click(screen.getByRole('button', { name: 'Da revisionare' }));

    await waitFor(() =>
      expect(AdminSeoApi.listPages).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, legalReviewStatus: 'Draft' }),
    );
  });

  it('render_LoadErrors_ShowErrorsNotAnEmptyList', async () => {
    vi.mocked(AdminSeoApi.listPages).mockRejectedValue(problemError(500, {}));
    vi.mocked(AdminSeoApi.getBudget).mockRejectedValue(problemError(500, {}));
    renderPage();

    expect(await screen.findByText('Impossibile caricare i contenuti')).toBeInTheDocument();
    expect(await screen.findByTestId('seo-ai-budget-error')).toHaveTextContent('Impossibile caricare il budget AI.');
    expect(screen.queryByText('Nessun contenuto')).not.toBeInTheDocument();
  });

  it('review_PendingRevision_ShowsSanitizedTextsAndApprovesOnlyAfterConfirmation', async () => {
    vi.mocked(AdminSeoApi.approveRevision).mockResolvedValue({ ...como, hasPendingRevision: false });
    renderPage();
    fireEvent.click(await screen.findByTestId('seo-review-page-como'));

    const pending = await screen.findByTestId('seo-review-pending-body');
    expect(pending).toHaveTextContent('Nuovo testo della guida');
    expect(pending.querySelector('img, script')).toBeNull();
    expect(screen.getByTestId('seo-review-published-body')).toHaveTextContent('Vecchio testo approvato');
    expect(within(screen.getByTestId('seo-review-pending')).getByTestId('ai-content-notice')).toHaveAttribute('data-kind', 'draft');
    expect(within(screen.getByTestId('seo-review-published')).getByTestId('ai-content-notice')).toHaveAttribute('data-kind', 'seo');
    expect(screen.getByTestId('seo-review-history')).toHaveTextContent('Approvato da auth0|legale');
    expect(screen.getByTestId('seo-review-history')).toHaveTextContent('nota: Parere n. 7');

    const approve = dialog().getByTestId('seo-review-approve');
    expect(approve).toBeDisabled();
    fireEvent.click(dialog().getByRole('checkbox', { name: 'Confermo che questo testo ha avuto la revisione legale' }));
    expect(approve).toBeDisabled();
    fireEvent.click(dialog().getByRole('checkbox', { name: 'Confermo di aver letto e revisionato questo testo' }));
    fireEvent.change(dialog().getByLabelText('Nota per lo storico (facoltativa)'), { target: { value: ' Parere n. 12 ' } });
    expect(approve).toBeEnabled();
    fireEvent.click(approve);

    await waitFor(() =>
      expect(AdminSeoApi.approveRevision).toHaveBeenCalledWith('page-como', {
        revisionId: 'rev-2',
        counselApproved: true,
        readConfirmed: true,
        note: 'Parere n. 12',
      }),
    );
    await waitFor(() => expect(screen.queryByTestId('seo-review-dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalled();
  });

  it('review_ApproveRefused_ShowsTheServerMessageAndKeepsTheDialog', async () => {
    vi.mocked(AdminSeoApi.approveRevision).mockRejectedValue(
      problemError(409, {
        code: 'seo_revision_outdated',
        detail: 'Nel frattempo è arrivata una revisione più recente: ricarica la pagina.',
      }),
    );
    renderPage();
    fireEvent.click(await screen.findByTestId('seo-review-page-como'));
    await screen.findByTestId('seo-review-pending-body');

    dialog().getAllByRole('checkbox').forEach((box) => fireEvent.click(box));
    fireEvent.click(dialog().getByTestId('seo-review-approve'));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Nel frattempo è arrivata una revisione più recente: ricarica la pagina.'),
    );
    expect(screen.getByTestId('seo-review-dialog')).toBeInTheDocument();
  });

  it('review_ContentNotGenerated_CannotBeApproved', async () => {
    vi.mocked(AdminSeoApi.getPage).mockResolvedValue({
      page: roma,
      pendingRevision: {
        id: 'rev-roma',
        generatedAt: '2026-09-20T08:00:00Z',
        contentStatus: 'AiProviderNotConfigured',
        promptVersion: 'seo-it-2026-09-v1',
        sourceDataVersion: 'v1',
        bodyHtml: '',
      },
      publishedRevision: null,
      reviewHistory: [],
    });
    renderPage();
    fireEvent.click(await screen.findByTestId('seo-review-page-roma'));

    expect(await screen.findByTestId('seo-review-not-publishable')).toBeInTheDocument();
    expect(dialog().getByTestId('seo-review-pending')).toHaveTextContent(
      'Contenuto non generato: provider AI non configurato',
    );
    expect(dialog().getByTestId('seo-review-published')).toHaveTextContent('La pagina non è pubblicata');
    expect(dialog().queryByTestId('seo-review-approve')).not.toBeInTheDocument();
    expect(dialog().queryByRole('checkbox')).not.toBeInTheDocument();
    expect(dialog().queryByTestId('ai-content-notice')).not.toBeInTheDocument();
  });

  it('withdraw_AsksConfirmationThenSendsTheReason', async () => {
    vi.mocked(AdminSeoApi.withdrawPage).mockResolvedValue({ ...como, isPublished: false });
    renderPage();
    fireEvent.click(await screen.findByTestId('seo-withdraw-page-como'));

    expect(dialog().getByText(/torna in bozza/)).toBeInTheDocument();
    expect(AdminSeoApi.withdrawPage).not.toHaveBeenCalled();
    fireEvent.change(dialog().getByLabelText('Nota (facoltativa)'), { target: { value: 'Da correggere' } });
    fireEvent.click(dialog().getByTestId('seo-withdraw-confirm'));

    await waitFor(() => expect(AdminSeoApi.withdrawPage).toHaveBeenCalledWith('page-como', { note: 'Da correggere' }));
  });

  it('generate_Confirmed_QueuesDraftsWithoutAutoApproval', async () => {
    vi.mocked(AdminSeoApi.generatePages).mockResolvedValue({
      jobId: 'job-1',
      enqueuedAt: '2026-09-25T08:00:00Z',
      comuneCount: 12,
      estimatedPages: 24,
    });
    renderPage();
    await screen.findByTestId('seo-review-page-como');

    fireEvent.click(screen.getByTestId('seo-regenerate-button'));
    expect(dialog().getByText(/restano in bozza/)).toBeInTheDocument();
    fireEvent.click(dialog().getByTestId('seo-regenerate-confirm'));

    await waitFor(() => expect(AdminSeoApi.generatePages).toHaveBeenCalledTimes(1));
    const request = vi.mocked(AdminSeoApi.generatePages).mock.calls[0][0];
    expect(request).toEqual({ comuneCodes: [], pageTypes: ['ComplianceGuide', 'TouristTaxCalc'], forceRegenerate: false });
    expect(request).not.toHaveProperty('autoApproveCounsel');
  });

  it('aiSettings_Stub_ShowsTheProviderForm', async () => {
    renderPage();

    expect(await screen.findByTestId('seo-ai-settings-status')).toHaveTextContent('Nessun provider esterno attivo');
    expect(screen.getByTestId('seo-ai-settings-link')).toHaveAttribute('href', '/app/admin/ai');
  });

  it('review_ContentNotGenerated_CanConfigureAiRegenerateOrWrite', async () => {
    vi.mocked(AdminSeoApi.generatePages).mockResolvedValue({
      jobId: 'job-roma',
      enqueuedAt: '2026-09-25T08:00:00Z',
      comuneCount: 1,
      estimatedPages: 1,
    });
    vi.mocked(AdminSeoApi.getPage).mockResolvedValue({
      page: roma,
      pendingRevision: {
        id: 'rev-roma',
        generatedAt: '2026-09-20T08:00:00Z',
        contentStatus: 'Placeholder',
        promptVersion: null,
        sourceDataVersion: 'v1',
        bodyHtml: '<p>Como: contenuto generato per affitti brevi.</p>',
      },
      publishedRevision: null,
      reviewHistory: [],
    });
    renderPage();
    fireEvent.click(await screen.findByTestId('seo-review-page-roma'));

    expect(await screen.findByTestId('seo-review-not-publishable')).toBeInTheDocument();
    fireEvent.click(dialog().getByTestId('seo-review-regenerate'));
    await waitFor(() =>
      expect(AdminSeoApi.generatePages).toHaveBeenCalledWith({
        comuneCodes: ['058091'],
        pageTypes: ['ComplianceGuide'],
        forceRegenerate: true,
      }),
    );

    fireEvent.click(dialog().getByTestId('seo-review-edit'));
    expect(dialog().getByTestId('seo-draft-editor')).toBeInTheDocument();
    fireEvent.click(dialog().getByTestId('seo-review-configure-ai'));
    await waitFor(() => expect(screen.queryByTestId('seo-review-dialog')).not.toBeInTheDocument());
    expect(screen.getByTestId('seo-ai-settings-card')).toBeInTheDocument();
  });

  function renderStaffConsole() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      createElement(
        FeatureFlagsContext.Provider,
        { value: { flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole: true }, isLoading: false } },
        createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, createElement(SeoDashboardPage))),
      ),
    );
  }

  it('review_StaffConsole_GoesToTheNextPageAndForgetsWhatWasConfirmed', async () => {
    vi.mocked(AdminSeoApi.getPage).mockImplementation(async (id) => id === 'page-como' ? comoDetail : {
      ...comoDetail, page: { ...roma, latestRevision: { ...como.latestRevision!, id: 'rev-roma' } }, pendingRevision: { ...comoDetail.pendingRevision!, id: 'rev-roma' },
    });
    renderStaffConsole();
    fireEvent.click(await screen.findByTestId('seo-review-page-como'));

    const panel = within(await screen.findByTestId('seo-review-dialog'));
    (await panel.findAllByRole('checkbox')).forEach((box) => fireEvent.click(box));
    expect(panel.getByTestId('seo-review-approve')).toBeEnabled();
    expect(panel.getByRole('button', { name: 'Precedente (K)' })).toBeDisabled();
    fireEvent.click(panel.getByRole('button', { name: 'Successivo (J)' }));

    expect(await panel.findByRole('heading', { name: 'Revisione: Roma · Guida adempimenti' })).toBeInTheDocument();
    panel.getAllByRole('checkbox').forEach((box) => expect(box).not.toBeChecked());
    expect(panel.getByTestId('seo-review-approve')).toBeDisabled();
  });

  it('pills_StaffConsole_ShowTheTotalOfEachStatusFromTheApi', async () => {
    vi.mocked(AdminSeoApi.listPages).mockImplementation(async (params) =>
      pagesResult([como], params?.legalReviewStatus === 'Draft' ? 12 : params?.legalReviewStatus === 'Reviewed' ? 116 : 128));
    renderStaffConsole();

    expect(await screen.findByRole('button', { name: /Da revisionare\s*12/ })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Revisionate\s*116/ })).toBeInTheDocument();
  });

  it('publication_WithdrawnPage_IsToReviewOnlyWhenANewerTextExists', async () => {
    const withdrawn = {
      ...roma, latestRevision: como.latestRevision,
      lastReviewEvent: { action: 'Withdrawn' as const, revisionId: 'rev-2', actorUserId: 'staff', occurredAt: '2026-09-21T08:00:00Z', counselApproved: false, note: null },
    };
    const newer = { ...withdrawn, id: 'page-newer', latestRevision: { ...como.latestRevision!, generatedAt: '2026-09-22T08:00:00Z' } };
    vi.mocked(AdminSeoApi.listPages).mockResolvedValue(pagesResult([withdrawn, newer]));
    renderPage();

    expect(await screen.findByTestId('seo-publication-page-roma')).toHaveTextContent('Ritirata');
    expect(screen.getByTestId('seo-publication-page-newer')).toHaveTextContent('Da revisionare');
  });

  it('review_StaffConsole_OpensTheReviewInASidePanel', async () => {
    renderStaffConsole();
    fireEvent.click(await screen.findByTestId('seo-review-page-como'));

    const panel = await screen.findByTestId('seo-review-dialog');
    expect(await within(panel).findByTestId('seo-review-pending-body')).toBeInTheDocument();
    expect(within(panel).getByTestId('seo-review-approve')).toBeInTheDocument();
  });
});
