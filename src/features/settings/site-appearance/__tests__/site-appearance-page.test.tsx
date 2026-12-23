import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { OrgsApi } from '@/api/orgs.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { AppContextKey } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import * as userQueries from '@/queries/use-users';
import { MEMBER_ROLE_KEYS, contextOf } from '@/test/org-contexts';
import type { OrgBranding } from '@/types';
import { SiteAppearancePage } from '../site-appearance-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/orgs.api', () => ({
  OrgsApi: {
    getBranding: vi.fn(),
    updateBranding: vi.fn(),
    uploadBrandingImage: vi.fn(),
    removeBrandingImage: vi.fn(),
  },
}));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/queries/use-users', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/queries/use-users')>();
  return { ...actual, useCurrentUser: vi.fn() };
});
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, action }: { title: string; action?: ReactNode }) => <><h1>{title}</h1>{action}</>,
}));

type CurrentUserResult = ReturnType<typeof userQueries.useCurrentUser>;
type WorkspaceResult = ReturnType<typeof useWorkspace>;

const PAGE_PATH = '/app/short-rent/settings/site-appearance';

function branding(overrides: Partial<OrgBranding> = {}): OrgBranding {
  return {
    logoUrl: null,
    heroImageUrl: null,
    primaryColor: null,
    publicThemeId: 'terra',
    publicFontId: null,
    tagline: null,
    slug: 'villa-parco',
    displayName: 'Villa Parco',
    showPoweredBy: true,
    ...overrides,
  };
}

function problemError(status: number, data: Record<string, unknown> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data,
  });
}

function mockContexts(contextKeys: AppContextKey[], roleKey?: string) {
  vi.mocked(useWorkspace).mockReturnValue({
    contexts: contextKeys.map((contextKey) => contextOf(contextKey, roleKey)),
  } as unknown as WorkspaceResult);
}

function renderPage({ publicSiteTokens = false }: { publicSiteTokens?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <I18nextProvider i18n={i18n}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, publicSiteTokens }, isLoading: false }}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[PAGE_PATH]}>
            <Routes>
              <Route path={PAGE_PATH} element={<SiteAppearancePage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </I18nextProvider>,
  );
}

function pickFile(kind: 'logo' | 'hero', file: File) {
  fireEvent.change(screen.getByTestId(`branding-image-${kind}-input`), { target: { files: [file] } });
}

describe('SiteAppearancePage', () => {
  beforeEach(async () => {
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = vi.fn(() => 'blob:preview');
      static revokeObjectURL = vi.fn();
    });
    await i18n.changeLanguage('it');
    mockContexts(['short-rent']);
    vi.mocked(userQueries.useCurrentUser).mockReturnValue({
      user: { orgId: 'org-1' },
      org: { id: 'org-1', name: 'Villa Parco', slug: 'villa-parco', planTier: 'Starter' },
      planTier: 'Starter',
    } as unknown as CurrentUserResult);
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('SiteAppearancePage_NotBillingAdmin_ShowsAdminRequiredWithoutCallingTheApi', () => {
    mockContexts(['supplier']);
    renderPage();

    expect(screen.getByTestId('site-appearance-admin-required')).toHaveTextContent(i18n.t('siteAppearance.adminRequired'));
    expect(OrgsApi.getBranding).not.toHaveBeenCalled();
  });

  it.each(MEMBER_ROLE_KEYS)(
    'SiteAppearancePage_MemberWithRoleKey_%s_ShowsAdminRequiredWithoutCallingTheApi',
    (roleKey) => {
      mockContexts(['short-rent'], roleKey);
      renderPage();

      expect(screen.getByTestId('site-appearance-admin-required')).toHaveTextContent(i18n.t('siteAppearance.adminRequired'));
      expect(OrgsApi.getBranding).not.toHaveBeenCalled();
      expect(OrgsApi.updateBranding).not.toHaveBeenCalled();
    },
  );

  it('SiteAppearancePage_WhileLoading_ShowsSkeleton', () => {
    vi.mocked(OrgsApi.getBranding).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByTestId('site-appearance-loading')).toBeInTheDocument();
  });

  it('SiteAppearancePage_LoadFails_ShowsErrorWithRetryNotAnEmptyForm', async () => {
    vi.mocked(OrgsApi.getBranding).mockRejectedValueOnce(problemError(500)).mockResolvedValueOnce(branding());
    renderPage();

    expect(await screen.findByTestId('site-appearance-error')).toHaveTextContent(i18n.t('siteAppearance.loadError'));
    expect(screen.queryByTestId('site-appearance-form')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorFallback.tryAgain') }));
    expect(await screen.findByTestId('site-appearance-form')).toBeInTheDocument();
  });

  it('SiteAppearancePage_SavedBranding_FillsFormAndPreview', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(
      branding({
        primaryColor: '#1a6b8f',
        publicThemeId: 'citta',
        publicFontId: 'classico',
        tagline: 'Baite in quota',
        logoUrl: 'https://cdn.test/logo.png',
      }),
    );
    renderPage();

    expect(await screen.findByTestId('site-primary-color-input')).toHaveValue('#1a6b8f');
    expect(screen.getByTestId('site-theme-citta')).toBeChecked();
    expect(screen.getByTestId('site-font-select')).toHaveValue('classico');
    expect(screen.getByTestId('site-tagline-input')).toHaveValue('Baite in quota');
    const preview = screen.getByTestId('site-preview-root');
    expect(preview).toHaveAttribute('data-theme', 'citta');
    expect(preview).toHaveAttribute('data-font', 'classico');
    expect(preview.style.getPropertyValue('--cz-public-primary')).toBe('#1a6b8f');
    expect(screen.getByTestId('site-preview-logo')).toHaveAttribute('src', 'https://cdn.test/logo.png');
    expect(within(preview).getByText('Baite in quota')).toBeInTheDocument();
    expect(screen.getByTestId('site-appearance-open-site')).toHaveAttribute('href', '/book/villa-parco');
  });

  it('SiteAppearancePage_ThemeOptions_ShowASampleOfEachTheme', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    for (const themeId of ['terra', 'mare', 'citta']) {
      expect(screen.getByTestId(`site-theme-sample-${themeId}`)).toHaveAttribute('data-theme', themeId);
    }
  });

  it('SiteAppearancePage_NoCustomColor_ShowsNoContrastPanelAndPickerShowsTheThemeColor', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    expect(screen.queryByTestId('site-color-contrast')).not.toBeInTheDocument();
    expect(screen.getByTestId('site-primary-color-picker')).toHaveValue('#a3431f');

    fireEvent.click(screen.getByTestId('site-theme-citta'));
    expect(screen.getByTestId('site-primary-color-picker')).toHaveValue('#2e2a26');
  });

  it('SiteAppearancePage_DarkColor_AnnouncesWhiteButtonTextWithItsContrast', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.change(screen.getByTestId('site-primary-color-input'), { target: { value: '#1a6b8f' } });

    expect(screen.getByTestId('site-color-contrast-button')).toHaveTextContent(/bianco/);
    expect(screen.getByTestId('site-color-contrast-button')).toHaveTextContent(/\d,\d:1/);
    expect(screen.queryByTestId('site-color-contrast-adjusted')).not.toBeInTheDocument();
    const preview = screen.getByTestId('site-preview-root');
    expect(preview.style.getPropertyValue('--cz-public-on-primary')).toBe('#ffffff');
  });

  it('SiteAppearancePage_LightColor_AnnouncesDarkButtonTextAndTheDarkerLinkVariant', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.change(screen.getByTestId('site-primary-color-input'), { target: { value: '#f4d03f' } });

    expect(screen.getByTestId('site-color-contrast-button')).toHaveTextContent(/scuro/);
    expect(screen.getByTestId('site-color-contrast-adjusted')).toBeInTheDocument();
    const preview = screen.getByTestId('site-preview-root');
    expect(preview.style.getPropertyValue('--cz-public-on-primary')).not.toBe('#ffffff');
    expect(preview.style.getPropertyValue('--cz-public-primary')).toBe('#f4d03f');
  });

  it('SiteAppearancePage_Save_SendsNormalizedColorThemeAndTagline', async () => {
    vi.mocked(OrgsApi.updateBranding).mockImplementation((payload) =>
      Promise.resolve(branding({ ...payload, publicThemeId: payload.publicThemeId })),
    );
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.click(screen.getByTestId('site-theme-citta'));
    fireEvent.change(screen.getByTestId('site-primary-color-input'), { target: { value: '#ABC' } });
    fireEvent.change(screen.getByTestId('site-tagline-input'), { target: { value: '  Nel cuore\n della città ' } });
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() =>
      expect(OrgsApi.updateBranding).toHaveBeenCalledWith({
        primaryColor: '#aabbcc',
        publicThemeId: 'citta',
        publicFontId: null,
        tagline: 'Nel cuore della città',
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('siteAppearance.saved')));
  });

  it('SiteAppearancePage_PublicSiteTokensOff_HidesTheColorSchemeAndDoesNotSendIt', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding({ publicColorScheme: 'dark' }));
    vi.mocked(OrgsApi.updateBranding).mockImplementation(async (payload) => branding(payload));
    renderPage();

    await screen.findByTestId('site-appearance-form');
    expect(screen.queryByTestId('site-color-scheme')).not.toBeInTheDocument();
    expect(screen.getByTestId('site-preview-root')).not.toHaveAttribute('data-public-scheme');
    fireEvent.change(screen.getByTestId('site-tagline-input'), { target: { value: 'Sul lago' } });
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() => expect(OrgsApi.updateBranding).toHaveBeenCalled());
    expect(vi.mocked(OrgsApi.updateBranding).mock.calls[0][0]).not.toHaveProperty('publicColorScheme');
  });

  it('SiteAppearancePage_PublicSiteTokensOn_OffersLightAndDarkUnderTheme', async () => {
    renderPage({ publicSiteTokens: true });

    const select = await screen.findByLabelText<HTMLSelectElement>('Tema', { selector: 'select' });
    expect(select).toHaveValue('light');
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Chiaro', 'Scuro']);
  });

  it('SiteAppearancePage_PublicSiteTokensOn_SavedDarkScheme_FillsTheSelectAndDarkensThePreview', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding({ publicColorScheme: 'dark' }));
    renderPage({ publicSiteTokens: true });

    expect(await screen.findByTestId('site-color-scheme')).toHaveValue('dark');
    expect(screen.getByTestId('site-preview-root')).toHaveAttribute('data-public-scheme', 'dark');
  });

  it('SiteAppearancePage_PublicSiteTokensOn_ChoosingDark_SendsTheScheme', async () => {
    vi.mocked(OrgsApi.updateBranding).mockImplementation(async (payload) => branding(payload));
    renderPage({ publicSiteTokens: true });

    fireEvent.change(await screen.findByTestId('site-color-scheme'), { target: { value: 'dark' } });
    expect(screen.getByTestId('site-preview-root')).toHaveAttribute('data-public-scheme', 'dark');
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() =>
      expect(OrgsApi.updateBranding).toHaveBeenCalledWith({
        primaryColor: null,
        publicThemeId: 'terra',
        publicFontId: null,
        publicColorScheme: 'dark',
        tagline: null,
      }),
    );
  });

  it('SiteAppearancePage_FontChosen_IsSentAndTheFontOfTheThemeIsSentAsNull', async () => {
    vi.mocked(OrgsApi.updateBranding).mockImplementation(async payload => branding(payload));
    renderPage();

    await screen.findByTestId('site-appearance-form');
    const font = screen.getByTestId('site-font-select');
    expect(font).toHaveValue('');
    expect(within(font).getAllByRole('option').map((option) => option.textContent)).toEqual(['Del tema (Editoriale)', 'Editoriale', 'Moderno', 'Classico']);
    fireEvent.change(font, { target: { value: 'classico' } });
    expect(screen.getByTestId('site-preview-root')).toHaveAttribute('data-font', 'classico');
    fireEvent.click(screen.getByTestId('save-site-appearance'));
    await waitFor(() =>
      expect(OrgsApi.updateBranding).toHaveBeenLastCalledWith({
        primaryColor: null,
        publicThemeId: 'terra',
        publicFontId: 'classico',
        tagline: null,
      }),
    );

    fireEvent.change(screen.getByTestId('site-font-select'), { target: { value: '' } });
    expect(screen.getByTestId('site-preview-root')).not.toHaveAttribute('data-font');
    fireEvent.click(screen.getByTestId('save-site-appearance'));
    await waitFor(() =>
      expect(OrgsApi.updateBranding).toHaveBeenLastCalledWith({
        primaryColor: null,
        publicThemeId: 'terra',
        publicFontId: null,
        tagline: null,
      }),
    );
  });

  it('SiteAppearancePage_ThemeColorChosen_SendsNullColor', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding({ primaryColor: '#123456' }));
    vi.mocked(OrgsApi.updateBranding).mockResolvedValue(branding());
    renderPage();

    fireEvent.click(await screen.findByTestId('site-primary-color-reset'));
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() =>
      expect(OrgsApi.updateBranding).toHaveBeenCalledWith({
        primaryColor: null,
        publicThemeId: 'terra',
        publicFontId: null,
        tagline: null,
      }),
    );
  });

  it('SiteAppearancePage_InvalidColor_ShowsErrorAndDoesNotSave', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.change(screen.getByTestId('site-primary-color-input'), { target: { value: 'rosso' } });
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    expect(await screen.findByTestId('site-primary-color-error')).toHaveTextContent(
      i18n.t('siteAppearance.errors.colorInvalid'),
    );
    expect(OrgsApi.updateBranding).not.toHaveBeenCalled();
  });

  it('SiteAppearancePage_TaglineTooLong_ShowsErrorAndDoesNotSave', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.change(screen.getByTestId('site-tagline-input'), { target: { value: 'a'.repeat(161) } });
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    expect(await screen.findByTestId('site-tagline-error')).toHaveTextContent(
      i18n.t('siteAppearance.errors.taglineTooLong', { maxLength: 160 }),
    );
    expect(OrgsApi.updateBranding).not.toHaveBeenCalled();
  });

  it('SiteAppearancePage_SaveRejectedByServer_ShowsTheBrandingErrorMessage', async () => {
    vi.mocked(OrgsApi.updateBranding).mockRejectedValue(
      problemError(422, { code: 'org_branding_theme_invalid', detail: 'server text' }),
    );
    renderPage();

    await screen.findByTestId('site-appearance-form');
    fireEvent.change(screen.getByTestId('site-tagline-input'), { target: { value: 'Test' } });
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(i18n.t('siteAppearance.errors.themeInvalid')));
  });

  it('SiteAppearancePage_Cancel_PutsBackEverythingThatWasNotSaved', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding({ tagline: 'Sul lago' }));
    renderPage();

    fireEvent.change(await screen.findByTestId('site-tagline-input'), { target: { value: 'Altro' } });
    pickFile('logo', new File(['draft'], 'draft.png', { type: 'image/png' }));
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Logo, Frase sotto il nome');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.cancel') }));

    expect(screen.getByTestId('site-tagline-input')).toHaveValue('Sul lago');
    expect(screen.queryByTestId('site-preview-logo')).not.toBeInTheDocument();
    expect(screen.getByTestId('save-site-appearance')).toBeDisabled();
    expect(OrgsApi.updateBranding).not.toHaveBeenCalled();
    expect(OrgsApi.uploadBrandingImage).not.toHaveBeenCalled();
  });

  it('discards local image previews without a request and releases the blob URL', async () => {
    renderPage();
    const save = await screen.findByTestId('save-site-appearance');
    expect(save).toBeDisabled();
    pickFile('logo', new File(['draft'], 'draft.png', { type: 'image/png' }));
    expect(save).toBeEnabled();
    fireEvent.click(screen.getByTestId('branding-image-logo-undo'));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(save).toBeDisabled();
    expect(OrgsApi.uploadBrandingImage).not.toHaveBeenCalled();
  });

  it('retries just the remaining changes after a partial save', async () => {
    vi.mocked(OrgsApi.uploadBrandingImage)
      .mockResolvedValueOnce(branding({ logoUrl: 'https://cdn.test/logo.png' }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(branding({ logoUrl: 'https://cdn.test/logo.png', heroImageUrl: 'https://cdn.test/cover.png' }));
    renderPage();
    const save = await screen.findByTestId('save-site-appearance');
    pickFile('logo', new File(['logo'], 'logo.png', { type: 'image/png' }));
    pickFile('hero', new File(['cover'], 'cover.png', { type: 'image/png' }));
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('siteAppearance.partial'));
    expect(screen.getByTestId('site-preview-logo')).toHaveAttribute('src', 'https://cdn.test/logo.png');
    fireEvent.click(save);
    await waitFor(() => expect(vi.mocked(OrgsApi.uploadBrandingImage).mock.calls.map(([kind]) => kind)).toEqual(['logo', 'hero', 'hero']));
    await waitFor(() => expect(screen.queryByTestId('branding-image-hero-undo')).toBeNull());
    expect(save).toBeDisabled();
  });

  it('SiteAppearancePage_UploadLogo_SendsFileAndShowsNewLogo', async () => {
    vi.mocked(OrgsApi.uploadBrandingImage).mockResolvedValue(branding({ logoUrl: 'https://cdn.test/new-logo.png' }));
    renderPage();

    await screen.findByTestId('site-appearance-images');
    const file = new File([new Uint8Array(1024)], 'logo.png', { type: 'image/png' });
    pickFile('logo', file);
    expect(OrgsApi.uploadBrandingImage).not.toHaveBeenCalled();
    expect(screen.getByTestId('site-preview-logo')).toHaveAttribute('src', 'blob:preview');
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() => expect(OrgsApi.uploadBrandingImage).toHaveBeenCalledWith('logo', file));
    await waitFor(() => expect(screen.getByTestId('branding-image-logo-current')).toHaveAttribute('src', 'https://cdn.test/new-logo.png'));
    expect(screen.getByTestId('branding-image-logo-remove')).toBeInTheDocument();
  });

  it('SiteAppearancePage_PickSvgLogo_ShowsTypeErrorWithoutUploading', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-images');
    pickFile('logo', new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));

    expect(await screen.findByTestId('branding-image-logo-error')).toHaveTextContent(i18n.t('siteAppearance.errors.imageType'));
    expect(OrgsApi.uploadBrandingImage).not.toHaveBeenCalled();
  });

  it('SiteAppearancePage_PickOversizedHero_ShowsSizeErrorWithoutUploading', async () => {
    renderPage();

    await screen.findByTestId('site-appearance-images');
    pickFile('hero', new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'hero.jpg', { type: 'image/jpeg' }));

    expect(await screen.findByTestId('branding-image-hero-error')).toHaveTextContent(
      i18n.t('siteAppearance.errors.imageTooLarge', { maxMb: 10 }),
    );
    expect(OrgsApi.uploadBrandingImage).not.toHaveBeenCalled();
  });

  it('SiteAppearancePage_HeroRejectedForDimensions_ShowsHeroLimits', async () => {
    vi.mocked(OrgsApi.uploadBrandingImage).mockRejectedValue(
      problemError(422, { code: 'org_branding_image_dimensions_invalid' }),
    );
    renderPage();

    await screen.findByTestId('site-appearance-images');
    pickFile('hero', new File([new Uint8Array(2048)], 'hero.jpg', { type: 'image/jpeg' }));
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        i18n.t('siteAppearance.errors.imageDimensions', { minWidth: 1200, minHeight: 400, maxWidth: 8000, maxHeight: 8000 }),
      ),
    );
  });

  it('SiteAppearancePage_RemoveHero_CallsApiAndShowsEmptyState', async () => {
    vi.mocked(OrgsApi.getBranding).mockResolvedValue(branding({ heroImageUrl: 'https://cdn.test/hero.jpg' }));
    vi.mocked(OrgsApi.removeBrandingImage).mockResolvedValue(branding());
    renderPage();

    fireEvent.click(await screen.findByTestId('branding-image-hero-remove'));
    expect(OrgsApi.removeBrandingImage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('save-site-appearance'));

    await waitFor(() => expect(OrgsApi.removeBrandingImage).toHaveBeenCalledWith('hero'));
    await waitFor(() => expect(screen.queryByTestId('branding-image-hero-current')).not.toBeInTheDocument());
    expect(screen.getByTestId('branding-image-hero')).toHaveTextContent(i18n.t('siteAppearance.images.hero.empty'));
  });
});
