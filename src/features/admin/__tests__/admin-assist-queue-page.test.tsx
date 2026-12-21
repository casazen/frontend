import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { onboardingApi } from '@/api/onboarding.api';
import { onboardingAssistApi } from '@/api/onboarding-assist.api';
import { problemError } from '@/features/onboarding/__tests__/onboarding-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import type { AdminAssistRequest, AssistQueueQuery, AssistRequestStatus, PagedAssistRequests } from '@/types/onboarding.types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { AdminAssistQueuePage } from '../admin-assist-queue-page';

vi.mock('@/api/onboarding.api', () => ({ onboardingApi: { listAssistQueue: vi.fn(), updateAssistRequest: vi.fn() } }));
vi.mock('@/api/onboarding-assist.api', () => ({ onboardingAssistApi: { getRequestDetail: vi.fn(), revealSecret: vi.fn(), storeVaultSecret: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, description }: { title: string; description?: string }) =>
    createElement('div', null, createElement('h1', null, title), description ? createElement('p', null, description) : null),
}));

const workspace = vi.hoisted(() => ({
  hasPermission: (() => true) as (context: string, permission: string) => boolean,
}));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => workspace }));

const R1 = '9d4f6a0e-2c1b-4c5d-8e7f-3a2b1c0d9e8f';
const R2 = '1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d';
const R3 = '5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';
const ORG = 'aa11bb22-cc33-4d44-8e55-ff6677889900';
const STAFF = 'auth0|6f7e8d9c0b1a2f3e4d5c';

function request(id: string, status: AssistRequestStatus, overrides: Partial<AdminAssistRequest> = {}): AdminAssistRequest {
  return {
    id,
    orgId: ORG,
    part: 'compliance',
    propertyId: '77777777-0000-4000-8000-000000000001',
    propertyName: 'Casa del Mare',
    comune: 'Rimini',
    context: 'panelPolice',
    status,
    requestedAt: '2026-11-12T08:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z',
    completedAt: null,
    assignedToUserId: null,
    staffNote: null,
    draftWizardType: null,
    draftEntityId: null,
    ...overrides,
  };
}

function page(items: AdminAssistRequest[], overrides: Partial<PagedAssistRequests> = {}): PagedAssistRequests {
  return { items, totalCount: items.length, page: 1, pageSize: 25, ...overrides };
}

const queue = vi.hoisted(() => ({ byStatus: {} as Record<string, unknown> }));

function answerQueue(byStatus: Partial<Record<AssistRequestStatus | 'all', PagedAssistRequests>>) {
  queue.byStatus = byStatus;
  vi.mocked(onboardingApi.listAssistQueue).mockImplementation((query?: AssistQueueQuery) =>
    Promise.resolve((queue.byStatus[query?.status ?? 'all'] ?? page([])) as PagedAssistRequests),
  );
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/admin/onboarding-assist']}>
          <AdminAssistQueuePage />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  workspace.hasPermission = () => true;
  answerQueue({ Requested: page([request(R1, 'Requested')]), InProgress: page([request(R2, 'InProgress', { assignedToUserId: STAFF, staffNote: 'Ho chiamato il titolare.' })]) });
  vi.mocked(onboardingApi.updateAssistRequest).mockReset();
  vi.mocked(onboardingAssistApi.getRequestDetail).mockReset();
  vi.mocked(onboardingAssistApi.revealSecret).mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

afterEach(() => {
  cleanup();
});

describe('AdminAssistQueuePage, the staff queue of the «Fallo per me» requests (E10/F03/US03/T03)', () => {
  it('AdminAssistQueuePage_WithoutThePermissionOfTheStaffQueue_SaysThereIsNoAccessAndSendsNoRequest', async () => {
    workspace.hasPermission = () => false;
    renderPage();

    expect(await screen.findByTestId('assist-no-access')).toHaveTextContent(i18n.t('onboardingPlan.assist.noAccess'));
    expect(onboardingApi.listAssistQueue).not.toHaveBeenCalled();
    expect(onboardingApi.updateAssistRequest).not.toHaveBeenCalled();
    expect(screen.queryByTestId('assist-filter')).not.toBeInTheDocument();
  });

  it('AdminAssistQueuePage_ByDefault_ListsTheOpenRequestsToTakeAndInProgressPagedByTheServer', async () => {
    renderPage();

    const requested = await screen.findByTestId('assist-requested-rows');
    const inProgress = await screen.findByTestId('assist-in-progress-rows');
    expect(onboardingApi.listAssistQueue).toHaveBeenCalledWith({ status: 'Requested', page: 1, pageSize: 25 });
    expect(onboardingApi.listAssistQueue).toHaveBeenCalledWith({ status: 'InProgress', page: 1, pageSize: 25 });
    expect(onboardingApi.listAssistQueue).toHaveBeenCalledTimes(2);
    const row = within(requested).getByTestId(`assist-row-${R1}`);
    expect(within(row).getByTestId('assist-row-title')).toHaveTextContent(
      i18n.t('onboardingPlan.assist.row.propertyComune', { context: i18n.t('onboardingPlan.assist.contexts.panelPolice'), property: 'Casa del Mare', comune: 'Rimini' }),
    );
    expect(within(row).getByTestId('assist-row-part')).toHaveTextContent(i18n.t('onboardingPlan.parts.compliance.title'));
    expect(within(row).getByTestId('assist-row-status')).toHaveTextContent(i18n.t('onboardingPlan.assist.status.requested'));
    expect(within(row).getByTestId('assist-row-when')).toHaveTextContent('2026');
    expect(screen.getByTestId('assist-notes')).toHaveTextContent(i18n.t('onboardingPlan.assist.hostSees'));
    expect(screen.getByTestId('assist-notes')).toHaveTextContent(i18n.t('onboardingPlan.assist.askTheUser'));
    const taken = within(inProgress).getByTestId(`assist-row-${R2}`);
    expect(within(taken).getByTestId('assist-row-id-assigned')).toHaveTextContent(STAFF.slice(0, 8));
    expect(within(taken).getByTestId('assist-row-id-assigned')).not.toHaveTextContent(STAFF);
    expect(within(taken).getByTestId('assist-row-note')).toHaveTextContent('Ho chiamato il titolare.');
  });

  it('AdminAssistQueuePage_WithTheRowsAndADialogOpen_HasNoAccessibilityViolationAxeCanFind', async () => {
    const { container } = renderPage();
    fireEvent.click(await screen.findByTestId('assist-row-take'));
    await screen.findByTestId('assist-dialog-take');

    await expectNoAxeViolations(container);
    await expectNoAxeViolations(document.body);
  });

  it('AdminAssistQueuePage_NothingOpen_SaysNessunaRichiestaApertaNeverAnEmptyShell', async () => {
    answerQueue({});
    renderPage();

    expect(await screen.findByTestId('assist-empty')).toHaveTextContent(i18n.t('onboardingPlan.assist.empty'));
    expect(screen.queryByTestId('assist-requested')).not.toBeInTheDocument();
  });

  it('AdminAssistQueuePage_TheReadFails_SaysItFailedWithARetryNeverThatNothingIsOpen', async () => {
    vi.mocked(onboardingApi.listAssistQueue).mockRejectedValue(problemError(500, {}));
    renderPage();

    expect(await screen.findByTestId('assist-requested-error')).toHaveTextContent(i18n.t('onboardingPlan.assist.loadError'));
    expect(screen.queryByTestId('assist-empty')).not.toBeInTheDocument();
    answerQueue({ Requested: page([request(R1, 'Requested')]) });
    fireEvent.click(within(screen.getByTestId('assist-requested-error')).getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    expect(await screen.findByTestId('assist-requested-rows')).toBeInTheDocument();
  });

  it('AdminAssistQueuePage_AListOfManyRequests_IsPagedByTheServerAndNeverFetchedWhole', async () => {
    answerQueue({ Requested: page([request(R1, 'Requested')], { totalCount: 60, pageSize: 25 }), InProgress: page([]) });
    renderPage();

    expect(await screen.findByTestId('assist-requested-pager-status')).toHaveTextContent(i18n.t('onboardingPlan.bulk.pager.status', { page: 1, pages: 3, total: 60 }));
    fireEvent.click(screen.getByTestId('assist-requested-pager-next'));

    await waitFor(() => expect(onboardingApi.listAssistQueue).toHaveBeenCalledWith({ status: 'Requested', page: 2, pageSize: 25 }));
  });

  it('AdminAssistQueuePage_APagePastTheEnd_IsNeverToldAsNoRequestsAndTheWayToTheLastPageIsOffered', async () => {
    // The staff is on the second of three pages of requests to take, and somebody works the last ones of it: the server answers an empty page 2 of a list that is down to one
    // page (it does not bring the page back). The list is not empty, so it must not say so, and the pager of a list of one page draws nothing.
    // (reset first: the calls of the tests before it are not this test's, and it counts them)
    vi.mocked(onboardingApi.listAssistQueue).mockReset().mockImplementation((query?: AssistQueueQuery) => {
      if (query?.status === 'InProgress') return Promise.resolve(page([]));
      if (query?.page === 2) return Promise.resolve(page([], { totalCount: 25, page: 2, pageSize: 25 }));
      return Promise.resolve(page([request(R1, 'Requested')], { totalCount: 60, page: 1, pageSize: 25 }));
    });
    renderPage();
    fireEvent.click(await screen.findByTestId('assist-requested-pager-next'));

    const pastTheEnd = await screen.findByTestId('assist-requested-past-end');
    expect(pastTheEnd).toHaveTextContent(i18n.t('onboardingPlan.assist.pageEmpty'));
    expect(pastTheEnd).not.toHaveTextContent(i18n.t('onboardingPlan.assist.emptySection'));
    expect(screen.queryByTestId('assist-requested-empty')).not.toBeInTheDocument();
    expect(screen.queryByTestId('assist-empty')).not.toBeInTheDocument();
    expect(screen.getByTestId('assist-in-progress-empty')).toHaveTextContent(i18n.t('onboardingPlan.assist.emptySection'));
    expect(screen.queryByTestId('assist-in-progress-past-end')).not.toBeInTheDocument();
    expect(onboardingApi.listAssistQueue).toHaveBeenCalledTimes(3);

    fireEvent.click(within(pastTheEnd).getByRole('button', { name: i18n.t('onboardingPlan.assist.lastPage') }));

    expect(await screen.findByTestId('assist-requested-rows')).toBeInTheDocument();
    expect(screen.queryByTestId('assist-requested-past-end')).not.toBeInTheDocument();
  });

  it('AdminAssistQueuePage_AFilterWithNoRequestAtAll_StillSaysSoAndOffersNoWayBack', async () => {
    answerQueue({ Done: page([]) });
    renderPage();
    await screen.findByTestId('assist-requested');

    fireEvent.change(screen.getByTestId('assist-filter'), { target: { value: 'done' } });

    expect(await screen.findByTestId('assist-list-empty')).toHaveTextContent(i18n.t('onboardingPlan.assist.emptyFiltered'));
    expect(screen.queryByTestId('assist-list-past-end')).not.toBeInTheDocument();
  });

  it('AdminAssistQueuePage_AStatusFilter_AsksTheServerForThatStatusOnlyAndAClosedRequestHasNoAction', async () => {
    answerQueue({ Done: page([request(R3, 'Done', { completedAt: '2026-11-12T09:00:00Z' })]) });
    renderPage();
    await screen.findByTestId('assist-requested');

    fireEvent.change(screen.getByTestId('assist-filter'), { target: { value: 'done' } });

    const rows = await screen.findByTestId('assist-list-rows');
    expect(onboardingApi.listAssistQueue).toHaveBeenCalledWith({ status: 'Done', page: 1, pageSize: 25 });
    const row = within(rows).getByTestId(`assist-row-${R3}`);
    expect(within(row).getByTestId('assist-row-status')).toHaveTextContent(i18n.t('onboardingPlan.assist.status.done'));
    expect(within(row).queryByRole('button', { name: i18n.t('onboardingPlan.assist.actions.take.label') })).not.toBeInTheDocument();
    expect(within(row).queryByTestId('assist-row-done')).not.toBeInTheDocument();
    expect(within(row).queryByTestId('assist-row-cancel')).not.toBeInTheDocument();
  });

  it('AssistRequestRow_ADoneRequest_SaysHowItWasClosedAndOneWithNoOutcomeRecordedDoesNotGuess', async () => {
    answerQueue({
      Done: page([
        request(R1, 'Done', { outcome: 'verified', completedAt: '2026-11-12T09:00:00Z' }),
        request(R2, 'Done', { outcome: 'declared', completedAt: '2026-11-12T09:00:00Z' }),
        request(R3, 'Done', { completedAt: '2026-11-12T09:00:00Z' }),
      ]),
    });
    renderPage();
    await screen.findByTestId('assist-requested');

    fireEvent.change(screen.getByTestId('assist-filter'), { target: { value: 'done' } });

    const rows = await screen.findByTestId('assist-list-rows');
    expect(within(within(rows).getByTestId(`assist-row-${R1}`)).getByTestId('assist-row-outcome')).toHaveTextContent(i18n.t('onboardingPlan.assist.row.outcome.verified'));
    expect(within(within(rows).getByTestId(`assist-row-${R2}`)).getByTestId('assist-row-outcome')).toHaveTextContent(i18n.t('onboardingPlan.assist.row.outcome.declared'));
    expect(within(within(rows).getByTestId(`assist-row-${R3}`)).queryByTestId('assist-row-outcome')).not.toBeInTheDocument();
  });

  it('AssistRequestRow_Title_HasThePictureOfWhatTheHelpIsAboutNextToItsWords', async () => {
    answerQueue({
      Requested: page([
        request(R1, 'Requested', { context: 'panelPolice' }),
        request(R2, 'Requested', { context: 'panelIstat' }),
        request(R3, 'Requested', { context: 'panelChannelAccess' }),
      ]),
    });
    renderPage();

    const rows = await screen.findByTestId('assist-requested-rows');
    const iconOf = (id: string) => within(within(rows).getByTestId(`assist-row-${id}`)).getByTestId('assist-row-title').querySelector('svg');
    expect(iconOf(R1)).toHaveClass('lucide-shield-check');
    expect(iconOf(R2)).toHaveClass('lucide-chart-column');
    expect(iconOf(R3)).toHaveClass('lucide-plug');
    expect(iconOf(R1)).toHaveAttribute('aria-hidden', 'true');
  });

  it('AssistRequestRow_AnOpenRequestTheHostReopened_ShowsWhatTheHostWroteAndOffersTheChecklist', async () => {
    answerQueue({
      Requested: page([request(R1, 'Requested', { hostNote: 'Il portale dice ancora che manca il collegamento.', reopenedAt: '2026-11-13T09:00:00Z' })]),
    });
    renderPage();

    const row = await screen.findByTestId(`assist-row-${R1}`);
    expect(within(row).getByTestId('assist-row-host-note')).toHaveTextContent('Il portale dice ancora che manca il collegamento.');
    expect(within(row).getByTestId('assist-row-open')).toHaveTextContent(i18n.t('onboardingPlan.assist.row.open'));
    expect(row.textContent ?? '').not.toMatch(/password|token|secret|credenzial/i);
  });

  describe('the checklist of a request (E20/F03/US02/T01)', () => {
    const detailOf = (status: AssistRequestStatus = 'Requested') => ({
      request: request(R1, status),
      checklist: [
        {
          propertyId: '77777777-0000-4000-8000-000000000001',
          propertyName: 'Casa del Mare',
          comune: 'Rimini',
          panelUser: { present: true, updatedAt: '2026-11-10T09:00:00Z' },
          policeCredentials: { present: true, updatedAt: '2026-11-11T09:00:00Z' },
          istatCredentials: { present: false, updatedAt: null, requirement: 'toVerify' as const },
          sender: { sender: 'ChannelManager' as const, changedAt: '2026-11-09T09:00:00Z', activationDeclared: false },
          steps: [{ kind: 'policeConnection' as const, channelCode: null, instructionsKey: 'panelPolice' as const, state: 'notStarted' as const, lastVerificationOutcome: null, completedAt: null }],
        },
      ],
    });

    it('AssistRequestRow_StaffConsole_OpensTheRequestInASidePanel', async () => {
      vi.mocked(onboardingAssistApi.getRequestDetail).mockResolvedValue(detailOf());
      const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
      render(
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole: true }, isLoading: false }}>
          <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/app/admin/onboarding-assist']}>
              <AdminAssistQueuePage />
            </MemoryRouter>
          </QueryClientProvider>
        </FeatureFlagsContext.Provider>,
      );

      fireEvent.click(within(await screen.findByTestId(`assist-row-${R1}`)).getByTestId('assist-row-open'));

      const panel = await screen.findByTestId('assist-detail-dialog');
      expect(await within(panel).findByTestId('assist-checklist')).toBeInTheDocument();
    });

    it('AssistRequestRow_OpenTheRequest_ReadsItsChecklistFromTheServerAndOpensNoCredentialBeforeAReason', async () => {
      vi.mocked(onboardingAssistApi.getRequestDetail).mockResolvedValue(detailOf());
      renderPage();

      fireEvent.click(within(await screen.findByTestId(`assist-row-${R1}`)).getByTestId('assist-row-open'));

      const dialog = await screen.findByTestId('assist-detail-dialog');
      expect(await within(dialog).findByTestId('assist-checklist')).toBeInTheDocument();
      expect(onboardingAssistApi.getRequestDetail).toHaveBeenCalledWith(R1);
      expect(within(dialog).getByTestId('assist-checklist-police')).toHaveTextContent(i18n.t('onboardingPlan.assist.checklist.presence.presentSince', { date: '11 novembre 2026' }));
      fireEvent.click(within(dialog).getByTestId('assist-reveal-open-Police'));
      expect(await screen.findByTestId('assist-reveal-dialog')).toHaveTextContent(i18n.t('onboardingPlan.assist.reveal.kinds.Police'));
      expect(onboardingAssistApi.revealSecret).not.toHaveBeenCalled();
    });

    it('AssistRequestRow_TheChecklistCannotBeRead_SaysSoWithARetryNeverAnEmptyChecklist', async () => {
      vi.mocked(onboardingAssistApi.getRequestDetail).mockRejectedValue(problemError(500, {}));
      renderPage();

      fireEvent.click(within(await screen.findByTestId(`assist-row-${R1}`)).getByTestId('assist-row-open'));

      const error = await screen.findByTestId('assist-detail-error');
      expect(error).toHaveTextContent(i18n.t('onboardingPlan.assist.detail.loadError'));
      expect(screen.queryByTestId('assist-checklist')).not.toBeInTheDocument();
      vi.mocked(onboardingAssistApi.getRequestDetail).mockResolvedValue(detailOf());
      fireEvent.click(within(error).getByRole('button', { name: i18n.t('shared.errorState.retry') }));
      expect(await screen.findByTestId('assist-checklist')).toBeInTheDocument();
    });

    it('AssistRequestRow_TheRequestIsNotThereAnyMore_IsNotFoundWhateverTheCacheStillHolds', async () => {
      vi.mocked(onboardingAssistApi.getRequestDetail).mockRejectedValue(problemError(404, { code: 'assist_request_not_found' }));
      renderPage();

      fireEvent.click(within(await screen.findByTestId(`assist-row-${R1}`)).getByTestId('assist-row-open'));

      expect(await screen.findByTestId('assist-detail-error')).toHaveTextContent(i18n.t('onboardingPlan.assist.detail.notFound'));
      expect(screen.queryByTestId('assist-checklist')).not.toBeInTheDocument();
    });

    it('AssistRequestRow_TheServerSaysTheRequestIsClosedNow_OffersNoOpeningWhateverTheRowSaid', async () => {
      // The row was read while the request was open; somebody closed it since: the dialog decides from the answer it reads, not from the row.
      vi.mocked(onboardingAssistApi.getRequestDetail).mockResolvedValue(detailOf('Done'));
      renderPage();

      fireEvent.click(within(await screen.findByTestId(`assist-row-${R1}`)).getByTestId('assist-row-open'));

      const dialog = await screen.findByTestId('assist-detail-dialog');
      expect(await within(dialog).findByTestId('assist-checklist-closed')).toBeInTheDocument();
      expect(within(dialog).queryByTestId('assist-reveal-open-Police')).not.toBeInTheDocument();
    });
  });

  it('AdminAssistQueuePage_AStatusThisVersionDoesNotKnow_IsShownAsNotUnderstoodAndHasNoAction', async () => {
    answerQueue({ Requested: page([request(R1, 'Quarantined' as never)]) });
    renderPage();

    const row = await screen.findByTestId(`assist-row-${R1}`);
    expect(within(row).getByTestId('assist-row-status')).toHaveAttribute('data-state', 'unknown');
    expect(within(row).queryByTestId('assist-row-take')).not.toBeInTheDocument();
    expect(within(row).queryByTestId('assist-row-done')).not.toBeInTheDocument();
  });

  it('AssistRequestRow_IdentifiersAreShortAndCopyWholeAndNothingMoreThanTheBackendSendsIsShown', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage();

    const row = await screen.findByTestId(`assist-row-${R1}`);
    expect(within(row).getByTestId('assist-row-id-request')).toHaveTextContent(R1.slice(0, 8));
    expect(within(row).getByTestId('assist-row-id-request')).not.toHaveTextContent(R1);
    fireEvent.click(within(within(row).getByTestId('assist-row-id-request')).getByRole('button'));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(R1));
    expect(toast.success).toHaveBeenCalledWith(i18n.t('onboardingPlan.assist.copied'));
    expect(row.textContent).not.toMatch(/password|token|secret|credenzial/i);
    expect(within(row).queryByTestId('assist-row-id-draft')).not.toBeInTheDocument();
  });

  it('AssistRequestRow_PrendiInCarico_OpensTheDialogWithTheCounterAndSendsTheStatusAndTheNote', async () => {
    vi.mocked(onboardingApi.updateAssistRequest).mockResolvedValue(request(R1, 'InProgress'));
    renderPage();

    fireEvent.click(await screen.findByTestId('assist-row-take'));

    const dialog = await screen.findByTestId('assist-dialog-take');
    expect(within(dialog).getByTestId('assist-note-counter')).toHaveTextContent('0/500');
    expect(dialog).toHaveTextContent(i18n.t('onboardingPlan.assist.note.hint'));
    expect(within(dialog).getByTestId('assist-note')).toHaveAttribute('maxlength', '500');
    fireEvent.change(within(dialog).getByTestId('assist-note'), { target: { value: 'Chiamo il titolare oggi.' } });
    expect(within(dialog).getByTestId('assist-note-counter')).toHaveTextContent('24/500');
    fireEvent.click(within(dialog).getByTestId('assist-dialog-confirm'));

    await waitFor(() => expect(onboardingApi.updateAssistRequest).toHaveBeenCalledWith(R1, { status: 'inProgress', note: 'Chiamo il titolare oggi.' }));
    await waitFor(() => expect(screen.queryByTestId('assist-dialog-take')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith(i18n.t('onboardingPlan.assist.updated'));
    await waitFor(() => expect(vi.mocked(onboardingApi.listAssistQueue).mock.calls.length).toBeGreaterThan(2));
  });

  it('AssistRequestRow_NoNote_SendsTheStatusAloneAndSegnaComeFattaAndAnnullaAreOfferedToo', async () => {
    vi.mocked(onboardingApi.updateAssistRequest).mockResolvedValue(request(R2, 'Done'));
    renderPage();
    const taken = await screen.findByTestId(`assist-row-${R2}`);
    expect(within(taken).queryByTestId('assist-row-take')).not.toBeInTheDocument();
    expect(within(taken).getByTestId('assist-row-cancel')).toBeInTheDocument();

    fireEvent.click(within(taken).getByTestId('assist-row-done'));
    fireEvent.click(within(await screen.findByTestId('assist-dialog-done')).getByTestId('assist-dialog-confirm'));

    await waitFor(() => expect(onboardingApi.updateAssistRequest).toHaveBeenCalledWith(R2, { status: 'done' }));
  });

  it('AssistRequestRow_ANoteWithAnEmailAddress_IsRefusedAndTheServerMessageIsShownUnderTheFieldWhileTheDialogStaysOpen', async () => {
    vi.mocked(onboardingApi.updateAssistRequest).mockRejectedValue(problemError(422, { code: 'assist_note_invalid', detail: 'La nota non può contenere un indirizzo email.' }));
    renderPage();

    fireEvent.click(await screen.findByTestId('assist-row-take'));
    const dialog = await screen.findByTestId('assist-dialog-take');
    fireEvent.change(within(dialog).getByTestId('assist-note'), { target: { value: 'scrivimi a mario@example.com' } });
    fireEvent.click(within(dialog).getByTestId('assist-dialog-confirm'));

    expect(await within(dialog).findByTestId('assist-note-error')).toHaveTextContent('La nota non può contenere un indirizzo email.');
    expect(within(dialog).getByTestId('assist-note')).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByTestId('assist-note')).toHaveValue('scrivimi a mario@example.com');
    expect(toast.success).not.toHaveBeenCalled();
    expect(within(dialog).getByTestId('assist-dialog-confirm')).toBeEnabled();
  });

  it('AssistRequestRow_WhileAnUpdateIsOnItsWay_EveryActionOfEveryRowIsOffAndASecondPressSendsNothing', async () => {
    let finish: (value: AdminAssistRequest) => void = () => undefined;
    vi.mocked(onboardingApi.updateAssistRequest).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    renderPage();
    fireEvent.click(await screen.findByTestId('assist-row-take'));
    const dialog = await screen.findByTestId('assist-dialog-take');
    const confirm = within(dialog).getByTestId('assist-dialog-confirm');

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(onboardingApi.updateAssistRequest).toHaveBeenCalledTimes(1));
    expect(within(dialog).getByTestId('assist-dialog-cancel')).toBeDisabled();
    expect(screen.getByTestId(`assist-row-${R2}`).querySelector('[data-testid="assist-row-done"]')).toBeDisabled();
    finish(request(R1, 'InProgress'));
    await waitFor(() => expect(screen.queryByTestId('assist-dialog-take')).not.toBeInTheDocument());
    expect(onboardingApi.updateAssistRequest).toHaveBeenCalledTimes(1);
  });

  it('AssistRequestRow_SomebodyClosedItFirst_SaysSoUnderTheNoteAndTheQueueIsReadAgain', async () => {
    vi.mocked(onboardingApi.updateAssistRequest).mockRejectedValue(problemError(409, { code: 'assist_request_closed', detail: 'La richiesta è già chiusa.' }));
    renderPage();
    fireEvent.click(await screen.findByTestId('assist-row-take'));
    const dialog = await screen.findByTestId('assist-dialog-take');

    fireEvent.click(within(dialog).getByTestId('assist-dialog-confirm'));

    expect(await within(dialog).findByTestId('assist-note-error')).toHaveTextContent('La richiesta è già chiusa.');
    await waitFor(() => expect(vi.mocked(onboardingApi.listAssistQueue).mock.calls.length).toBeGreaterThan(2));
  });
});
