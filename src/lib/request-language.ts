import type { InternalAxiosRequestConfig } from 'axios';

const LANGUAGE_HEADER = 'Accept-Language';

// Letters, digits and hyphens: a value the browser sends to the API on another origin without asking it first.
const LANGUAGE_TAG = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/;

let readLanguage: (() => string | undefined) | null = null;

/** The translations say how to read the language on the screen, so the API client never has to import them. */
export function setRequestLanguage(read: (() => string | undefined) | null): void {
  readLanguage = read;
}

// An anonymous page keeps the languages of the browser: the server chooses the language of a guest from them, and the page follows the server.
export function attachRequestLanguage(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (config.public || config.headers.has(LANGUAGE_HEADER)) return config;
  const language = readLanguage?.();
  if (language && LANGUAGE_TAG.test(language)) config.headers.set(LANGUAGE_HEADER, language);
  return config;
}
