import { afterEach, describe, expect, it } from 'vitest';
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { attachRequestLanguage, setRequestLanguage } from '../request-language';

function request(config: Partial<InternalAxiosRequestConfig> = {}): InternalAxiosRequestConfig {
  return { url: '/agents/overview', headers: new AxiosHeaders(), ...config } as InternalAxiosRequestConfig;
}

const languageOf = (config: InternalAxiosRequestConfig) => attachRequestLanguage(config).headers.get('Accept-Language');

describe('the language of a request', () => {
  afterEach(() => setRequestLanguage(null));

  it('is the one the app is shown in, also after it changes', () => {
    let shown = 'en';
    setRequestLanguage(() => shown);
    expect(languageOf(request())).toBe('en');

    shown = 'it';
    expect(languageOf(request())).toBe('it');
  });

  it('is left to the browser until the app says its language', () => {
    expect(languageOf(request())).toBeUndefined();

    setRequestLanguage(() => undefined);
    expect(languageOf(request())).toBeUndefined();
  });

  it('stays the one the caller asked for', () => {
    setRequestLanguage(() => 'it');

    expect(languageOf(request({ headers: new AxiosHeaders({ 'Accept-Language': 'en' }) }))).toBe('en');
    expect(languageOf(request({ headers: new AxiosHeaders({ 'accept-language': 'de' }) }))).toBe('de');
  });

  it('is left to the browser on an anonymous page, where the server reads the languages of the guest', () => {
    setRequestLanguage(() => 'it');

    expect(languageOf(request({ url: '/public/checkin/TESTTOKEN', public: true }))).toBeUndefined();
  });

  it.each(['it, en;q=0.8', 'it\r\nX-Other: 1', '', '*'])('is never something else than a language tag (%j)', (shown) => {
    setRequestLanguage(() => shown);

    expect(languageOf(request())).toBeUndefined();
  });

  it('keeps a regional tag as it is', () => {
    setRequestLanguage(() => 'en-US');

    expect(languageOf(request())).toBe('en-US');
  });
});
