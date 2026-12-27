import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AxiosError } from 'axios';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

vi.mock('@/config/api.config', () => ({
  apiConfig: { baseURL: 'https://api.test/api', timeout: 5000 },
}));

type Reply = { status: number; data?: unknown };
type Responder = (config: InternalAxiosRequestConfig, callIndex: number) => Reply;

async function load(respond: Responder = () => ({ status: 200, data: { ok: true } })) {
  const axiosModule = await import('@/lib/axios');
  const errors = await import('@/lib/api-errors');
  const calls: InternalAxiosRequestConfig[] = [];

  const adapter: AxiosAdapter = async (config) => {
    calls.push(config);
    const { status, data } = respond(config, calls.length - 1);
    const response: AxiosResponse = { status, data, statusText: '', headers: {}, config, request: {} };
    if (status >= 200 && status < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      {},
      response,
    );
  };
  axiosModule.default.defaults.adapter = adapter;

  const getAccessToken = vi.fn(async (): Promise<string | undefined> => 'cached-token');
  const refreshAccessToken = vi.fn(async (): Promise<string | undefined> => 'fresh-token');
  const onSessionExpired = vi.fn();
  const onForbidden = vi.fn();
  const onAccountInactive = vi.fn();
  const onOnboardingRequired = vi.fn();
  axiosModule.setApiAuthHandlers({ getAccessToken, refreshAccessToken, onSessionExpired });
  axiosModule.setApiForbiddenHandler(onForbidden);
  axiosModule.setApiAccountInactiveHandler(onAccountInactive);
  axiosModule.setApiOnboardingRequiredHandler(onOnboardingRequired);

  const authorization = (index: number) => calls[index]?.headers.get('Authorization');

  return {
    api: axiosModule.default,
    axiosModule,
    errors,
    calls,
    authorization,
    getAccessToken,
    refreshAccessToken,
    onSessionExpired,
    onForbidden,
    onAccountInactive,
    onOnboardingRequired,
  };
}

beforeEach(() => {
  vi.resetModules();
  window.sessionStorage.clear();
});

describe('request interceptor: explicit public flag (A9-20)', () => {
  it('request_resendCheckInLink_attachesBearerToken', async () => {
    const ctx = await load();
    await ctx.api.post('/bookings/11111111-1111-1111-1111-111111111111/checkin/resend-link');

    expect(ctx.getAccessToken).toHaveBeenCalledTimes(1);
    expect(ctx.authorization(0)).toBe('Bearer cached-token');
  });

  it('request_authProfileAndLogout_attachBearerToken', async () => {
    const ctx = await load();
    await ctx.api.get('/auth/profile');
    await ctx.api.post('/auth/logout');

    expect(ctx.authorization(0)).toBe('Bearer cached-token');
    expect(ctx.authorization(1)).toBe('Bearer cached-token');
  });

  it('request_publicPathWithoutFlag_stillAttachesToken', async () => {
    const ctx = await load();
    await ctx.api.get('/public/orgs/demo');

    expect(ctx.authorization(0)).toBe('Bearer cached-token');
  });

  it('request_publicFlag_sendsNoTokenAndNeverAsksForOne', async () => {
    const ctx = await load();
    await ctx.api.get('/public/orgs/demo', { public: true });

    expect(ctx.getAccessToken).not.toHaveBeenCalled();
    expect(ctx.calls).toHaveLength(1);
    expect(ctx.authorization(0)).toBeFalsy();
  });

  it('apiClient_publicOption_isForwardedToInterceptor', async () => {
    const ctx = await load();
    const { ApiClient } = await import('@/api/client');

    await ApiClient.get('/legal/tos', undefined, { public: true });
    await ApiClient.post('/public/bookings', { a: 1 }, { public: true });
    await ApiClient.get('/properties');

    expect(ctx.authorization(0)).toBeFalsy();
    expect(ctx.authorization(1)).toBeFalsy();
    expect(ctx.authorization(2)).toBe('Bearer cached-token');
  });

  it('publicApiModules_everyAnonymousCall_isSentWithoutToken', async () => {
    const ctx = await load(() => ({ status: 200, data: {} }));
    const { publicOrgApi } = await import('@/api/public-org.api');
    const { publicBookingApi } = await import('@/api/public-booking.api');
    const { publicCheckinApi } = await import('@/api/checkin.api');
    const { PublicSeoApi } = await import('@/api/public-seo.api');
    const { LegalApi } = await import('@/api/legal.api');
    const { propertiesApi } = await import('@/api/properties.api');
    const { DomainApi } = await import('@/api/domain.api');
    const { publicSupplierApi } = await import('@/api/public-supplier.api');
    const { registerSupplier, lookupSupplierInvite, fetchSupplierRegistrationOptions } = await import(
      '@/services/supplier-api'
    );

    await Promise.all([
      publicOrgApi.getPublicOrg('demo'),
      publicOrgApi.getOrgProperties('demo'),
      publicOrgApi.getOrgProperty('demo', 'p1'),
      publicBookingApi.createDirectBooking({} as never),
      publicBookingApi.lookupGuestBooking({ orgSlug: 'demo', bookingCode: 'K7M4Q-9XP2H', email: 'guest@example.test' }),
      publicBookingApi.sendGuestCheckInLink({ orgSlug: 'demo', bookingCode: 'K7M4Q-9XP2H', email: 'guest@example.test' }),
      publicBookingApi.getCheckoutOutcome('b1', 'tok'),
      publicBookingApi.resumeCheckoutPayment('b1', 'tok'),
      publicCheckinApi.getContext('tok'),
      publicCheckinApi.submit('tok', {} as never),
      PublicSeoApi.getComplianceGuide('lazio', 'roma'),
      PublicSeoApi.getTouristTaxPage('roma'),
      PublicSeoApi.calculateTouristTax({} as never),
      LegalApi.getTos(),
      LegalApi.getPrivacy(),
      LegalApi.getDpa(),
      LegalApi.getSubprocessors(),
      propertiesApi.search({}),
      propertiesApi.getPublicProperty('p1'),
      DomainApi.resolveHost('example.test'),
      publicSupplierApi.getShowcase('mario-rossi'),
      registerSupplier(
        { email: 'a@example.test', legalName: 'A', phone: '1', comuneCode: 'H501' },
        { authenticated: false },
      ),
      lookupSupplierInvite('tok'),
      fetchSupplierRegistrationOptions(),
    ]);

    expect(ctx.calls).toHaveLength(24);
    expect(ctx.getAccessToken).not.toHaveBeenCalled();
    ctx.calls.forEach((_, index) => expect(ctx.authorization(index)).toBeFalsy());
  });

  it('registerSupplier_signedIn_sendsBearerTokenSoTheAccountIsLinked', async () => {
    const ctx = await load(() => ({ status: 201, data: { orgId: 'o1' } }));
    const { registerSupplier } = await import('@/services/supplier-api');

    await registerSupplier(
      { email: 'a@example.test', legalName: 'A', phone: '1', comuneCode: 'H501', inviteToken: 'tok' },
      { authenticated: true },
    );

    expect(ctx.authorization(0)).toBe('Bearer cached-token');
    expect(ctx.calls[0]?.data).toContain('"inviteToken":"tok"');
  });

  it('supplierShowcase_getShowcase_usesApiBaseUrlNotRelativeFetch', async () => {
    const ctx = await load(() => ({ status: 200, data: { slug: 'mario-rossi' } }));
    const { publicSupplierApi } = await import('@/api/public-supplier.api');

    await publicSupplierApi.getShowcase('mario rossi');

    expect(ctx.calls[0].baseURL).toBe('https://api.test/api');
    expect(ctx.calls[0].url).toBe('/public/suppliers/mario%20rossi');
  });
});

describe('request interceptor: the language of the app', () => {
  const language = (call: InternalAxiosRequestConfig) => call.headers.get('Accept-Language');

  it('request_signedIn_carriesTheLanguageOnTheScreenAndFollowsItsChange', async () => {
    const ctx = await load();
    const { default: i18n } = await import('@/i18n/config');

    await i18n.changeLanguage('en');
    await ctx.api.get('/agents/overview');
    await i18n.changeLanguage('it');
    await ctx.api.post('/agents/runs/r1/answer', { option: 'approve' });

    expect(ctx.calls.map(language)).toEqual(['en', 'it']);
  });

  it('request_callerNamesALanguage_keepsTheOneOfTheCaller', async () => {
    const ctx = await load();
    const { default: i18n } = await import('@/i18n/config');
    const { ApiClient } = await import('@/api/client');
    const { fileApi } = await import('@/api/file.api');

    await i18n.changeLanguage('it');
    await ApiClient.get('/agents/templates', undefined, { headers: { 'Accept-Language': 'en' } });
    await fileApi.get('/bookings/export', undefined, { 'Accept-Language': 'en' });

    expect(ctx.calls.map(language)).toEqual(['en', 'en']);
  });

  it('request_anonymousPageOrWidget_leavesTheLanguageToTheBrowser', async () => {
    const ctx = await load(() => ({ status: 200, data: {} }));
    const { default: i18n } = await import('@/i18n/config');
    const { publicCheckinApi } = await import('@/api/checkin.api');
    const { publicOrgApi } = await import('@/api/public-org.api');

    await i18n.changeLanguage('en');
    await publicCheckinApi.getContext('tok');
    await publicOrgApi.getPublicOrg('demo');

    expect(ctx.calls.map(language)).toEqual([undefined, undefined]);
  });

  it('request_translationsNeverLoaded_leavesTheLanguageToTheBrowser', async () => {
    const ctx = await load();

    await ctx.api.get('/properties');

    expect(language(ctx.calls[0])).toBeUndefined();
  });
});

describe('request interceptor: never sends a protected request without a token (A9-22)', () => {
  it('request_getterThrowsLoginRequired_rejectsUnsentAndStartsRelogin', async () => {
    const ctx = await load();
    ctx.getAccessToken.mockRejectedValue(Object.assign(new Error('Login required'), { error: 'login_required' }));

    const failure = await ctx.api.get('/bookings').catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ctx.errors.AuthTokenUnavailableError);
    expect((failure as InstanceType<typeof ctx.errors.AuthTokenUnavailableError>).reason).toBe('login_required');
    expect(ctx.calls).toHaveLength(0);
    expect(ctx.onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('request_getterFailsTransiently_rejectsUnsentWithoutRelogin', async () => {
    const ctx = await load();
    ctx.getAccessToken.mockRejectedValue(new Error('Timeout'));

    await expect(ctx.api.get('/bookings')).rejects.toBeInstanceOf(ctx.errors.AuthTokenUnavailableError);
    expect(ctx.calls).toHaveLength(0);
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });

  it('request_getterReturnsNoToken_rejectsUnsent', async () => {
    const ctx = await load();
    ctx.getAccessToken.mockResolvedValue(undefined);

    await expect(ctx.api.get('/bookings')).rejects.toBeInstanceOf(ctx.errors.AuthTokenUnavailableError);
    expect(ctx.calls).toHaveLength(0);
  });

  it('request_noAuthProviderMounted_rejectsUnsent', async () => {
    const ctx = await load();
    ctx.axiosModule.setApiAuthHandlers(null);

    const failure = await ctx.api.get('/bookings').catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ctx.errors.AuthTokenUnavailableError);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe('response interceptor: 401 → refresh once, then re-login (A9-22)', () => {
  it('response401_refreshSucceeds_replaysOnceAndResolves', async () => {
    const ctx = await load((_, index) => (index === 0 ? { status: 401 } : { status: 200, data: { id: 'b1' } }));
    ctx.getAccessToken.mockResolvedValueOnce('stale-token').mockResolvedValueOnce('fresh-token');

    const response = await ctx.api.get('/bookings/b1');

    expect(response.data).toEqual({ id: 'b1' });
    expect(ctx.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(ctx.calls).toHaveLength(2);
    expect(ctx.authorization(0)).toBe('Bearer stale-token');
    expect(ctx.authorization(1)).toBe('Bearer fresh-token');
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });

  it('response401_afterReplay_startsReloginOnceAndRejects', async () => {
    const ctx = await load(() => ({ status: 401 }));

    const failure = await ctx.api.get('/bookings').catch((e: unknown) => e);

    expect((failure as AxiosError).response?.status).toBe(401);
    expect(ctx.calls).toHaveLength(2);
    expect(ctx.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(ctx.onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('response401_refreshFails_startsReloginWithoutReplay', async () => {
    const ctx = await load(() => ({ status: 401 }));
    ctx.refreshAccessToken.mockRejectedValue(Object.assign(new Error('x'), { error: 'missing_refresh_token' }));

    await expect(ctx.api.get('/bookings')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.calls).toHaveLength(1);
    expect(ctx.onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('response401_concurrentRequests_startReloginOnlyOnce', async () => {
    const ctx = await load(() => ({ status: 401 }));

    await Promise.allSettled([ctx.api.get('/bookings'), ctx.api.get('/properties'), ctx.api.get('/users/me')]);

    expect(ctx.onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('response401_reloginStartedLessThanAMinuteAgo_doesNotRedirectAgain', async () => {
    const ctx = await load(() => ({ status: 401 }));
    window.sessionStorage.setItem(ctx.axiosModule.RELOGIN_GUARD_STORAGE_KEY, String(Date.now() - 5_000));

    await expect(ctx.api.get('/bookings')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });

  it('response401_previousReloginOutsideGuardWindow_redirectsAgain', async () => {
    const ctx = await load(() => ({ status: 401 }));
    window.sessionStorage.setItem(
      ctx.axiosModule.RELOGIN_GUARD_STORAGE_KEY,
      String(Date.now() - ctx.axiosModule.RELOGIN_GUARD_MS - 1_000),
    );

    await expect(ctx.api.get('/bookings')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('response401_publicRequest_neitherRefreshesNorRelogs', async () => {
    const ctx = await load(() => ({ status: 401 }));

    await expect(ctx.api.get('/public/checkin/tok', { public: true })).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.refreshAccessToken).not.toHaveBeenCalled();
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });
});

describe('response interceptor: 403 → no-access page (A9-22)', () => {
  it('response403_protectedReadWithoutCode_opensNoAccess', async () => {
    const ctx = await load(() => ({ status: 403, data: { title: 'Forbidden', status: 403 } }));

    await expect(ctx.api.get('/bookings/b1')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).toHaveBeenCalledTimes(1);
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });

  it('response403_businessCode_isLeftToTheCaller', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'plan_required' } }));

    await expect(ctx.api.get('/orgs/o1/domain')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403_write_isLeftToTheMutation', async () => {
    const ctx = await load(() => ({ status: 403 }));

    await expect(ctx.api.post('/properties', {})).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403_publicRequest_doesNotOpenNoAccess', async () => {
    const ctx = await load(() => ({ status: 403 }));

    await expect(ctx.api.get('/public/orgs/demo', { public: true })).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403_readSentAsPost_opensNoAccessLikeAGet', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'forbidden' } }));

    await expect(ctx.api.post('/crm/guests/search', {}, { read: true })).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).toHaveBeenCalledTimes(1);
  });

  it('response403_readSentAsPost_businessCode_isLeftToTheCaller', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'plan_required' } }));

    await expect(ctx.api.post('/guests/search', {}, { read: true })).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403_plainPost_stillLeftToTheMutation', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'forbidden' } }));

    await expect(ctx.api.post('/guests', {})).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });
});

describe('response interceptor: the host reads of the identity verification keep their 403 on their own screen (post-merge review of E22/F02/US01)', () => {
  it.each([
    ['theDoorQrOfAProperty', '/properties/p1/door-qr', async () => (await import('@/api/checkin.api')).propertyDoorQrApi.get('p1')],
    ['theSettingsOfTheIdentityCheck', '/settings/biometrics', async () => (await import('@/api/biometric-settings.api')).biometricSettingsApi.get()],
    ['theStateOfTheModels', '/admin/biometrics/status', async () => (await import('@/api/biometric-settings.api')).biometricSettingsApi.getModelsStatus()],
  ])('response403_%s_isLeftToItsScreenAndNeverOpensNoAccess', async (_name, url, read) => {
    const ctx = await load(() => ({ status: 403 }));

    await expect(read()).rejects.toMatchObject({ response: { status: 403 } });

    expect(ctx.calls).toHaveLength(1);
    expect(ctx.calls[0].url).toBe(url);
    expect(ctx.authorization(0)).toBe('Bearer cached-token');
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });
});

describe('response interceptor: 403 account_inactive → account disabled page (PL-03)', () => {
  const inactive = { status: 403, data: { status: 403, code: 'account_inactive', detail: 'Account disattivato' } };

  it('response403AccountInactive_read_opensAccountDisabledNotNoAccess', async () => {
    const ctx = await load(() => inactive);

    await expect(ctx.api.get('/users/me')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onAccountInactive).toHaveBeenCalledTimes(1);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
    expect(ctx.onOnboardingRequired).not.toHaveBeenCalled();
  });

  it('response403AccountInactive_write_alsoOpensAccountDisabled', async () => {
    const ctx = await load(() => inactive);

    await expect(ctx.api.post('/properties', {})).rejects.toBeInstanceOf(AxiosError);
    await expect(ctx.api.delete('/users/auth0%7Cother')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onAccountInactive).toHaveBeenCalledTimes(2);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403OtherCodes_doNotOpenAccountDisabled', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'forbidden' } }));

    await expect(ctx.api.get('/bookings/b1')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onForbidden).toHaveBeenCalledTimes(1);
    expect(ctx.onAccountInactive).not.toHaveBeenCalled();
  });
});

describe('response interceptor: 403 onboarding_required → onboarding (PL-02)', () => {
  const ONBOARDING_REQUIRED = { status: 403, data: { code: 'onboarding_required', status: 403 } };

  it('response403OnboardingRequired_read_opensOnboardingNotNoAccess', async () => {
    const ctx = await load(() => ONBOARDING_REQUIRED);

    await expect(ctx.api.get('/properties')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onOnboardingRequired).toHaveBeenCalledTimes(1);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403OnboardingRequired_write_opensOnboarding', async () => {
    const ctx = await load(() => ONBOARDING_REQUIRED);

    await expect(ctx.api.post('/guests', {})).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onOnboardingRequired).toHaveBeenCalledTimes(1);
    expect(ctx.onForbidden).not.toHaveBeenCalled();
  });

  it('response403GenericForbidden_doesNotOpenOnboarding', async () => {
    const ctx = await load(() => ({ status: 403, data: { code: 'forbidden' } }));

    await expect(ctx.api.get('/bookings/b1')).rejects.toBeInstanceOf(AxiosError);
    expect(ctx.onOnboardingRequired).not.toHaveBeenCalled();
    expect(ctx.onForbidden).toHaveBeenCalledTimes(1);
  });

  it('response403OnboardingRequired_messageIsTranslated', async () => {
    const ctx = await load(() => ONBOARDING_REQUIRED);
    const { default: i18n } = await import('@/i18n/config');

    const error = await ctx.api.post('/bookings', {}).catch((e: unknown) => e);

    expect(ctx.errors.getProblemMessage(error, i18n.t)).toBe(i18n.t('apiErrors.codes.onboardingRequired'));
  });
});

describe('logging (A1-34, A9-36)', () => {
  it('request_authenticatedCallsAndRefresh_neverWriteToTheConsole', async () => {
    const spies = (['log', 'info', 'debug', 'warn', 'error'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    try {
      const ctx = await load((config, callIndex) => (callIndex === 0 ? { status: 401 } : { status: 200, data: config.url }));

      await ctx.api.get('/properties');
      await ctx.api.get('/bookings');

      expect(ctx.refreshAccessToken).toHaveBeenCalledTimes(1);
      expect(ctx.calls).toHaveLength(3);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe('demo workspace boundaries', () => {
  it('only scopes protected calls and keeps the list on the original JWT', async () => {
    const ctx = await load();
    const { selectWorkspace } = await import('@/lib/demo-workspace');
    selectWorkspace({ id: 'demo', primary: false });
    const { listWorkspaces } = await import('@/api/workspaces.api');
    await listWorkspaces();
    await ctx.api.get('/users/me');
    await ctx.api.get('/public/features', { public: true });
    selectWorkspace();
    await ctx.api.get('/users/me');
    expect(ctx.calls.map(c => c.headers.get('X-Demo-Workspace'))).toEqual([undefined, 'demo', undefined, undefined]);
    expect(ctx.authorization(0)).toBe('Bearer cached-token');
    expect(ctx.authorization(2)).toBeUndefined();
  });

  it('cancels a write if the workspace changes while obtaining the token', async () => {
    const ctx = await load();
    const { selectWorkspace } = await import('@/lib/demo-workspace');
    selectWorkspace({ id: 'demo', primary: false });
    ctx.getAccessToken.mockImplementationOnce(async () => {
      selectWorkspace();
      return 'token';
    });
    await expect(ctx.api.post('/bookings')).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(ctx.calls).toHaveLength(0);
  });

  it('discards a late response instead of populating another workspace cache', async () => {
    const { selectWorkspace } = await import('@/lib/demo-workspace');
    const ctx = await load(() => {
      selectWorkspace({ id: 'demo', primary: false });
      return { status: 200, data: { private: true } };
    });
    await expect(ctx.api.get('/bookings')).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(ctx.calls).toHaveLength(1);
  });

  it('never replays a failed write in another workspace after refresh', async () => {
    const ctx = await load((_, index) => ({ status: index === 0 ? 401 : 200 }));
    const { selectWorkspace } = await import('@/lib/demo-workspace');
    selectWorkspace({ id: 'demo', primary: false });
    ctx.refreshAccessToken.mockImplementationOnce(async () => {
      selectWorkspace({ id: 'other', primary: false });
      return 'new-token';
    });
    await expect(ctx.api.post('/bookings')).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(ctx.calls).toHaveLength(1);
    expect(ctx.onSessionExpired).not.toHaveBeenCalled();
  });
});
