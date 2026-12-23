import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { DomainApi } from '@/api/domain.api';
import type { DomainSurfaces, OrgDomainConfig } from '@/types/domain.types';
import { CustomDomainSettingsPage } from '../custom-domain-settings-page';
import { ORG_DOMAIN_QUERY_KEY } from '../use-org-domain';

vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner' }], hasPermission: () => true }),
}));
vi.mock('@/api/domain.api', () => ({
  DomainApi: {
    getDomain: vi.fn(),
    setDomain: vi.fn(),
    verifyDomain: vi.fn(),
    setSurfaces: vi.fn(),
    requestOwnerLogin: vi.fn(),
    resolveHost: vi.fn(),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));
const entitlement = vi.hoisted(() => ({ canUseCustomDomain: true }));
vi.mock('@/queries/use-users', () => ({
  useCurrentUser: () => ({
    org: { id: 'org-1', slug: 'villa-mare' },
    user: { orgId: 'org-1', onboardingRequired: false },
  }),
  useEntitlement: () => ({ data: { canUseCustomDomain: entitlement.canUseCustomDomain } }),
}));

const BASE: OrgDomainConfig = {
  orgId: 'org-1',
  publicHostMode: 'CustomDomain',
  subdomain: null,
  customDomain: 'www.tuavilla.it',
  domainVerificationStatus: 'Pending',
  canUseCustomDomain: true,
  dnsInstructions: {
    cnameHost: 'www.tuavilla.it',
    cnameTarget: 'cname.example-target.test',
    txtHost: '_casazen-challenge.www.tuavilla.it',
    txtValue: 'token-123',
    sslNote: 'nota server',
    aRecordValues: ['203.0.113.10'],
    vercelTxtHost: null,
    vercelTxtValue: null,
  },
  publicUrls: { pathUrl: 'https://sito.test/book/villa-mare', subdomainUrl: null, customDomainUrl: null },
  status: {
    detail: 'ownership_txt_missing',
    message: 'messaggio del server',
    checkedAt: '2026-10-01T10:00:00Z',
    verifiedAt: null,
    activationAvailable: true,
    autoCheckActive: true,
  },
};

function config(overrides: Partial<OrgDomainConfig> = {}, status: Partial<NonNullable<OrgDomainConfig['status']>> = {}) {
  return { ...BASE, ...overrides, status: { ...BASE.status!, ...status } } as OrgDomainConfig;
}

function renderPage(client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, null, createElement(CustomDomainSettingsPage)),
      ),
    ),
  );
}

describe('CustomDomainSettingsPage (BK-17, A3-25)', () => {
  beforeEach(async () => {
    entitlement.canUseCustomDomain = true;
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('page_Loading_ShowsTheLoadingText', () => {
    vi.mocked(DomainApi.getDomain).mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(screen.getByTestId('domain-loading')).toHaveTextContent(i18n.t('domain.settings.loading'));
  });

  it('page_LoadFails_ShowsTheErrorWithRetryNotAnEmptyForm', async () => {
    vi.mocked(DomainApi.getDomain).mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(config());
    renderPage();

    const alert = await screen.findByTestId('domain-load-error');
    expect(alert).toHaveTextContent(i18n.t('domain.settings.loadError'));
    expect(screen.queryByTestId('save-domain-settings')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: i18n.t('domain.settings.retry') }));

    expect(await screen.findByTestId('domain-current-config')).toBeInTheDocument();
    expect(screen.queryByTestId('domain-load-error')).not.toBeInTheDocument();
  });

  it('page_PendingOwnershipTxt_SaysItIsWaitingForDnsWithTheReasonAndTheRecords', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    renderPage();

    const panel = await screen.findByTestId('domain-status-panel');
    expect(panel).toHaveAttribute('data-state', 'waitingDns');
    expect(screen.getByTestId('domain-status-badge')).toHaveTextContent(i18n.t('domain.state.waitingDns'));
    expect(screen.getByTestId('domain-state-description')).toHaveTextContent(i18n.t('domain.issues.ownership_txt_missing'));
    expect(panel).not.toHaveTextContent('messaggio del server');
    expect(screen.getByTestId('domain-last-check')).not.toHaveTextContent(i18n.t('domain.neverChecked'));
    expect(screen.getByTestId('domain-auto-check')).toHaveTextContent(i18n.t('domain.autoCheck.active'));
    expect(screen.getByTestId('verify-domain-button')).toBeEnabled();

    const dns = screen.getByTestId('dns-instructions-panel');
    expect(within(dns).getByTestId('dns-record-txt')).toHaveTextContent('token-123');
    expect(within(dns).getByTestId('dns-record-cname')).toHaveTextContent('cname.example-target.test');
    expect(within(dns).getByTestId('dns-record-a')).toHaveTextContent('203.0.113.10');
    expect(within(dns).queryByTestId('dns-record-provider-txt')).not.toBeInTheDocument();
    expect(dns).toHaveTextContent(i18n.t('domain.dns.sslNote'));
    expect(dns).not.toHaveTextContent('nota server');
    expect(screen.queryByText(i18n.t('domain.settings.customDomainUrl'), { exact: false })).not.toBeInTheDocument();
  });

  it('copies the host and TXT independently, keeps the public link usable and shows the address in its field', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    renderPage();
    const txt = await screen.findByTestId('dns-record-txt');
    expect(txt).toHaveAttribute('data-outstanding');
    expect(screen.getByTestId('dns-record-cname')).not.toHaveAttribute('data-outstanding');
    fireEvent.click(within(txt).getByRole('button', { name: i18n.t('domain.dns.copyHost', { record: i18n.t('domain.dns.txt') }) }));
    fireEvent.click(screen.getByTestId('copy-txt-value'));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('domain.settings.copy') }));
    expect(writeText.mock.calls).toEqual([['_casazen-challenge.www.tuavilla.it'], ['token-123'], [BASE.publicUrls.pathUrl]]);
    expect(screen.getByTestId('custom-domain-input')).toHaveValue('www.tuavilla.it');
  });

  it('puts the CNAME first when routing is the outstanding issue', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config({}, { detail: 'dns_not_pointing' }));
    renderPage();
    const cname = await screen.findByTestId('dns-record-cname');
    expect(cname).toHaveAttribute('data-outstanding');
    expect(cname.compareDocumentPosition(screen.getByTestId('dns-record-txt')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('page_VercelAsksItsOwnTxt_ShowsThatRecordToo', async () => {
    const base = config({}, { detail: 'vercel_verification_pending' });
    vi.mocked(DomainApi.getDomain).mockResolvedValue({
      ...base,
      dnsInstructions: { ...base.dnsInstructions!, vercelTxtHost: '_vercel.tuavilla.it', vercelTxtValue: 'vc-domain-verify=abc' },
    });
    renderPage();

    const record = await screen.findByTestId('dns-record-provider-txt');
    expect(record).toHaveTextContent('_vercel.tuavilla.it');
    expect(record).toHaveTextContent('vc-domain-verify=abc');
  });

  it('page_PlatformNotConfigured_SaysActivatingAndThatNothingOnDnsWillChangeIt', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(
      config({}, { detail: 'vercel_not_configured', activationAvailable: false }),
    );
    renderPage();

    const panel = await screen.findByTestId('domain-status-panel');
    expect(panel).toHaveAttribute('data-state', 'activating');
    expect(screen.getByTestId('domain-status-badge')).toHaveTextContent(i18n.t('domain.state.activating'));
    expect(screen.getByTestId('domain-activation-unavailable')).toHaveTextContent(i18n.t('domain.activationUnavailable'));
    expect(screen.getByTestId('domain-state-description')).toHaveTextContent(i18n.t('domain.issues.vercel_not_configured'));
  });

  it('page_NeverChecked_SaysSoAndAutoCheckStoppedExplainsHowToResume', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config({}, { checkedAt: null, autoCheckActive: false }));
    renderPage();

    expect(await screen.findByTestId('domain-last-check')).toHaveTextContent(i18n.t('domain.neverChecked'));
    expect(screen.getByTestId('domain-auto-check')).toHaveTextContent(i18n.t('domain.autoCheck.stopped'));
  });

  it('page_Verified_ShowsActiveWithTheLinkAndNoVerifyButton', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(
      config(
        {
          domainVerificationStatus: 'Verified',
          publicUrls: { ...BASE.publicUrls, customDomainUrl: 'https://www.tuavilla.it' },
        },
        { detail: null, verifiedAt: '2026-10-01T09:00:00Z' },
      ),
    );
    renderPage();

    const panel = await screen.findByTestId('domain-status-panel');
    expect(panel).toHaveAttribute('data-state', 'verified');
    expect(screen.getByTestId('domain-status-badge')).toHaveTextContent(i18n.t('domain.state.verified'));
    expect(screen.getByTestId('domain-verified-at')).toBeInTheDocument();
    expect(screen.queryByTestId('verify-domain-button')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://www.tuavilla.it' })).toHaveAttribute('href', 'https://www.tuavilla.it');
  });

  it('page_Failed_ShowsTheReasonAsAlertAndKeepsTheCheckButton', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(
      config({ domainVerificationStatus: 'Failed' }, { detail: 'domain_taken' }),
    );
    renderPage();

    const panel = await screen.findByTestId('domain-status-panel');
    expect(panel).toHaveAttribute('data-state', 'failed');
    expect(within(panel).getByRole('alert')).toHaveTextContent(i18n.t('domain.issues.domain_taken'));
    expect(screen.getByTestId('domain-status-badge')).toHaveTextContent(i18n.t('domain.state.failed'));
    expect(screen.getByTestId('verify-domain-button')).toBeInTheDocument();
  });

  it('page_PlanLapsed_SaysTheSiteIsNotServedOnTheDomain', async () => {
    entitlement.canUseCustomDomain = false;
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config({ canUseCustomDomain: false }));
    renderPage();

    expect(await screen.findByTestId('domain-plan-lapsed')).toHaveTextContent(i18n.t('domain.settings.planLapsed'));
  });

  it('page_AddressChanged_IsSavedOnlyOnceChangedAndCanBeDiscarded', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    vi.mocked(DomainApi.setDomain).mockResolvedValue(config({ publicHostMode: 'CasazenSubdomain', customDomain: null, subdomain: 'casa-lago' }));
    renderPage();

    const save = await screen.findByTestId('save-domain-settings');
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByTestId('host-mode-CasazenPath'));
    expect(save).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.cancel') }));
    expect(screen.getByTestId('host-mode-CustomDomain')).toBeChecked();
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByTestId('host-mode-CasazenSubdomain'));
    fireEvent.change(screen.getByTestId('subdomain-input'), { target: { value: 'casa-lago' } });
    fireEvent.click(save);

    await waitFor(() =>
      expect(DomainApi.setDomain).toHaveBeenCalledWith('org-1', { hostMode: 'CasazenSubdomain', subdomain: 'casa-lago', customDomain: undefined }),
    );
  });

  it('page_PlanWithoutCustomDomain_TheChoiceIsOffWithTheWayToThePlan', async () => {
    entitlement.canUseCustomDomain = false;
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config({ publicHostMode: 'CasazenPath', customDomain: null, canUseCustomDomain: false }));
    renderPage();

    expect(await screen.findByTestId('host-mode-CustomDomain')).toBeDisabled();
    expect(within(screen.getByTestId('upgrade-cta')).getByRole('link')).toHaveAttribute('href', '/app/short-rent/settings/plan');
  });

  it('page_PlanAllowsCustomDomain_NoPlanNote', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    renderPage();

    await screen.findByTestId('domain-status-panel');
    expect(screen.queryByTestId('domain-plan-lapsed')).not.toBeInTheDocument();
  });

  it('verify_StillWaiting_ToastsTheReasonInTheUsersLanguage', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    vi.mocked(DomainApi.verifyDomain).mockResolvedValue({
      domainVerificationStatus: 'Pending',
      customDomain: 'www.tuavilla.it',
      checkedAt: '2026-10-01T10:05:00Z',
      detail: 'dns_not_pointing',
      message: 'testo del server',
    });
    renderPage();

    fireEvent.click(await screen.findByTestId('verify-domain-button'));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(i18n.t('domain.issues.dns_not_pointing')));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('verify_UnknownCode_ToastsTheServerMessage', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    vi.mocked(DomainApi.verifyDomain).mockResolvedValue({
      domainVerificationStatus: 'Pending',
      customDomain: 'www.tuavilla.it',
      checkedAt: '2026-10-01T10:05:00Z',
      detail: 'something_new',
      message: 'testo del server',
    });
    renderPage();

    fireEvent.click(await screen.findByTestId('verify-domain-button'));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith('testo del server'));
  });

  it('verify_Verified_ToastsSuccess', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    vi.mocked(DomainApi.verifyDomain).mockResolvedValue({
      domainVerificationStatus: 'Verified',
      customDomain: 'www.tuavilla.it',
      checkedAt: '2026-10-01T10:05:00Z',
      detail: null,
      message: null,
    });
    renderPage();

    fireEvent.click(await screen.findByTestId('verify-domain-button'));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('domain.settings.verifySuccess')));
  });

  it('verify_RequestFails_ToastsAnErrorWithoutAnUnhandledRejection', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config());
    vi.mocked(DomainApi.verifyDomain).mockRejectedValue(new Error('network'));
    renderPage();

    fireEvent.click(await screen.findByTestId('verify-domain-button'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(i18n.t('domain.settings.verifyFailed')));
  });
});

const SURFACES: DomainSurfaces = {
  guestAreaOnOwnDomain: false,
  ownerPortalOnOwnDomain: false,
  useOwnDomainForLinks: false,
  ownerLoginHostState: 'NotRequested',
  ownerLoginAutomatic: true,
  effective: { guestArea: false, ownerPortal: false, ownerLoginReady: false, linksOnOwnDomain: false },
};

/** A verified domain on its own address, as the backend sends it (the `surfaces` come with the flag `WhiteLabelHost` on, otherwise `null`). */
function verified(overrides: Partial<OrgDomainConfig> = {}) {
  return config(
    { domainVerificationStatus: 'Verified', publicUrls: { ...BASE.publicUrls, customDomainUrl: 'https://www.tuavilla.it' }, ...overrides },
    { detail: null, verifiedAt: '2026-10-01T09:00:00Z' },
  );
}

describe('CustomDomainSettingsPage: what runs on the agency domain (E40/F02/US02)', () => {
  beforeEach(async () => {
    entitlement.canUseCustomDomain = true;
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    ['null', { surfaces: null }],
    ['absent', {}],
  ] as const)('surfaces %s: no surfaces block', async (_name, overrides) => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(verified(overrides));
    renderPage();

    expect(await screen.findByTestId('domain-status-panel')).toHaveAttribute('data-state', 'verified');
    expect(screen.queryByTestId('domain-surfaces-panel')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('surfaces_TheDomainIsNotVerified_NoSurfacesBlock', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(config({ surfaces: SURFACES }));
    renderPage();

    expect(await screen.findByTestId('domain-status-panel')).toHaveAttribute('data-state', 'waitingDns');
    expect(screen.queryByTestId('domain-surfaces-panel')).not.toBeInTheDocument();
  });

  it('surfaces_VerifiedDomain_TheSwitchesShowTheStoredValuesAndASaveShowsTheSavedState', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(
      verified({ surfaces: { ...SURFACES, guestAreaOnOwnDomain: true, effective: { ...SURFACES.effective, guestArea: true } } }),
    );
    vi.mocked(DomainApi.setSurfaces).mockResolvedValue(
      verified({
        surfaces: {
          ...SURFACES,
          guestAreaOnOwnDomain: true,
          useOwnDomainForLinks: true,
          effective: { ...SURFACES.effective, guestArea: true, linksOnOwnDomain: true },
        },
      }),
    );
    renderPage();

    const panel = await screen.findByTestId('domain-surfaces-panel');
    const guest = within(panel).getByRole('switch', { name: i18n.t('domain.surfaces.guestArea.label') });
    const owner = within(panel).getByRole('switch', { name: i18n.t('domain.surfaces.ownerPortal.label') });
    const links = within(panel).getByRole('switch', { name: i18n.t('domain.surfaces.links.label') });
    expect(guest).toBeChecked();
    expect(owner).not.toBeChecked();
    expect(links).not.toBeChecked();

    fireEvent.click(links);

    await waitFor(() =>
      expect(DomainApi.setSurfaces).toHaveBeenCalledWith('org-1', {
        guestAreaOnOwnDomain: true,
        ownerPortalOnOwnDomain: false,
        useOwnDomainForLinks: true,
      }),
    );
    expect(DomainApi.setSurfaces).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('domain-surface-links-note')).toHaveTextContent('https://www.tuavilla.it');
    expect(links).toBeChecked();
    expect(toast.success).toHaveBeenCalledWith(i18n.t('domain.settings.saved'));
  });

  it('surfaces_ASaveOfASwitch_LeavesWhatIsTypedInTheModeFormAlone', async () => {
    vi.mocked(DomainApi.getDomain).mockResolvedValue(verified({ surfaces: SURFACES }));
    vi.mocked(DomainApi.setSurfaces).mockResolvedValue(verified({ surfaces: { ...SURFACES, guestAreaOnOwnDomain: true } }));
    renderPage();

    const input = await screen.findByTestId('custom-domain-input');
    expect(input).toHaveValue('www.tuavilla.it');
    fireEvent.change(input, { target: { value: 'www.altro.it' } });
    fireEvent.click(await screen.findByRole('switch', { name: i18n.t('domain.surfaces.guestArea.label') }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('domain.settings.saved')));
    await waitFor(() => expect(screen.getByRole('switch', { name: i18n.t('domain.surfaces.guestArea.label') })).toBeEnabled());
    expect(screen.getByTestId('custom-domain-input')).toHaveValue('www.altro.it');
  });

  it('page_OpensWithTheDomainInTheCache_ReadsItAgainAndStartsFromTheSavedMode', async () => {
    // The client of the app keeps a query fresh for five minutes and does not read it again on mount: this page does (`fresh`), because the platform checks the domain while nobody looks.
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000, refetchOnMount: false }, mutations: { retry: false } },
    });
    client.setQueryData([ORG_DOMAIN_QUERY_KEY, 'org-1'], config());
    vi.mocked(DomainApi.getDomain).mockResolvedValue(verified({ surfaces: SURFACES }));
    renderPage(client);

    expect(screen.getByTestId('host-mode-CustomDomain')).toBeChecked();
    expect(screen.getByTestId('custom-domain-input')).toHaveValue('www.tuavilla.it');
    expect(await screen.findByTestId('domain-surfaces-panel')).toBeInTheDocument();
    expect(DomainApi.getDomain).toHaveBeenCalledTimes(1);
  });
});
