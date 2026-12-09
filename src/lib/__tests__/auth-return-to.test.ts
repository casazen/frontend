import { describe, it, expect } from 'vitest';
import { currentReturnTo, safeReturnTo } from '../auth-return-to';

describe('safeReturnTo', () => {
  it('pathOfThisOrigin_IsKept', () => {
    expect(safeReturnTo('/register?inviteToken=abc')).toBe('/register?inviteToken=abc');
    expect(safeReturnTo('/app/supplier/activation')).toBe('/app/supplier/activation');
  });

  it.each([
    'https://evil.example/register',
    '//evil.example/register',
    '/\\evil.example',
    // Browsers drop tab and newline while they parse a URL, so `/<tab>/evil.example` would be followed as `//evil.example`.
    '/\t/evil.example',
    '/\n/evil.example',
    '/app\tx',
    'javascript:alert(1)',
    'register',
    '/app\u0000',
    '',
  ])('unsafeOrForeign_%j_IsRejected', (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });

  it('nonString_IsRejected', () => {
    expect(safeReturnTo(undefined)).toBeNull();
    expect(safeReturnTo(42)).toBeNull();
  });
});

describe('currentReturnTo', () => {
  it('location_JoinsPathQueryAndHash', () => {
    expect(currentReturnTo({ pathname: '/register', search: '?inviteToken=abc', hash: '#top' })).toBe(
      '/register?inviteToken=abc#top',
    );
  });

  it('currentReturnTo_CallbackPageOfTheChannelManager_LeavesTheCodeAndTheStateOut', () => {
    expect(
      currentReturnTo({ pathname: '/app/short-rent/integrations/octorate', search: '?code=the-code&state=the-state', hash: '' }),
    ).toBe('/app/short-rent/integrations/octorate');
    expect(
      currentReturnTo({
        pathname: '/app/short-rent/integrations/octorate',
        search: '?step=why&error=access_denied&state=the-state',
        hash: '#top',
      }),
    ).toBe('/app/short-rent/integrations/octorate?step=why#top');
  });
});
