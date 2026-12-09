import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isOAuthCallbackPath, searchWithoutOAuthCallback } from '@/lib/oauth-callback-paths';
import {
  isFacebookLoginUrl,
  META_CALLBACK_PATH,
  openFacebookLogin,
  readMetaCallback,
  safeReturnPath,
  searchWithoutMetaCallback,
  takeReturnPath,
} from '../meta-callback';

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('Meta callback helpers', () => {
  it('reads a granted login, a refusal and a code without its state', () => {
    expect(readMetaCallback(new URLSearchParams('code=c&state=s'))).toEqual({ kind: 'granted', code: 'c', state: 's' });
    expect(readMetaCallback(new URLSearchParams('error=access_denied&state=s'))).toEqual({ kind: 'refused' });
    expect(readMetaCallback(new URLSearchParams('code=c'))).toEqual({ kind: 'refused' });
    expect(readMetaCallback(new URLSearchParams(''))).toBeNull();
  });

  it('takes the single-use code and state out of the address of the callback page only', () => {
    expect(searchWithoutMetaCallback(META_CALLBACK_PATH, '?code=c&state=s&keep=1')).toBe('?keep=1');
    expect(searchWithoutMetaCallback(`${META_CALLBACK_PATH}/`, '?error=access_denied&error_reason=user_denied')).toBe('');
    expect(searchWithoutMetaCallback('/app/short-rent/crm/campaigns', '?code=c')).toBe('?code=c');
    expect(isOAuthCallbackPath(META_CALLBACK_PATH)).toBe(true);
    expect(searchWithoutOAuthCallback(META_CALLBACK_PATH, '?code=c&state=s')).toBe('');
  });

  it('keeps a return path only inside the web app', () => {
    expect(safeReturnPath('/app/short-rent/crm/campaigns?studio=asset-1')).toBe('/app/short-rent/crm/campaigns?studio=asset-1');
    expect(safeReturnPath('https://evil.example/app')).toBeNull();
    expect(safeReturnPath('//evil.example/app')).toBeNull();
    expect(safeReturnPath('/app//evil.example')).toBeNull();
    expect(safeReturnPath('/login')).toBeNull();
    expect(safeReturnPath(`/app/${'a'.repeat(500)}`)).toBeNull();
  });

  it('sends the browser only to Facebook Login, remembering the page to come back to once', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    expect(isFacebookLoginUrl('http://www.facebook.com/dialog/oauth')).toBe(false);
    expect(isFacebookLoginUrl('https://www.facebook.com.evil.example/dialog/oauth')).toBe(false);
    expect(openFacebookLogin('https://evil.example/oauth', '/app/short-rent/crm/campaigns')).toBe(false);
    expect(assign).not.toHaveBeenCalled();

    expect(openFacebookLogin('https://www.facebook.com/v27.0/dialog/oauth?config_id=1', '/app/short-rent/crm/campaigns?studio=a')).toBe(true);
    expect(assign).toHaveBeenCalledWith('https://www.facebook.com/v27.0/dialog/oauth?config_id=1');
    expect(takeReturnPath()).toBe('/app/short-rent/crm/campaigns?studio=a');
    expect(takeReturnPath()).toBeNull();
  });
});
