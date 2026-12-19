import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { askMessages } from '@/i18n/ask-messages';

/**
 * Decision of the owner of the product (2026-12-18): the texts never name the channel manager CasaZen connects to. They say «il tuo channel
 * manager» / «your channel manager». Keys, routes, API paths and types keep their technical name: only what a person reads is checked here.
 * As in no-supplier-name.test.ts: a text that has to name it is a decision of the owner of the product, not an exception to add here.
 */
const NAME = /octorate/i;

/** `fonte_codice` lists the source files of a page of the guide: the generator never publishes it. */
const UNPUBLISHED_FIELD = /^fonte_codice:/;

const ROOT = process.cwd();
const LOCALES_DIR = resolve(ROOT, 'src/i18n/locales');
const GUIDE_SOURCES_DIR = resolve(ROOT, 'guida/contenuti');
const GUIDE_PAGES_DIR = resolve(ROOT, 'public/guida');

function texts(node: unknown, path = ''): Array<[string, string]> {
  if (typeof node === 'string') return [[path, node]];
  if (Array.isArray(node)) return node.flatMap((item, index) => texts(item, `${path}[${index}]`));
  if (node !== null && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => texts(value, path ? `${path}.${key}` : key));
  }
  return [];
}

function lines(file: string): Array<[string, string]> {
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line, index): [string, string] => [`${file.slice(ROOT.length + 1)}:${index + 1}`, line])
    .filter(([, line]) => !UNPUBLISHED_FIELD.test(line));
}

const LOCALE_FILES = readdirSync(LOCALES_DIR).filter((name) => name.endsWith('.json'));

describe('no name of the channel manager in the texts', () => {
  it.each(LOCALE_FILES)('%s: no value names it', (name) => {
    const all = texts(JSON.parse(readFileSync(join(LOCALES_DIR, name), 'utf8')));
    expect(all.length).toBeGreaterThan(0);

    expect(all.filter(([, text]) => NAME.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('the answers of the assistant do not name it', () => {
    const all = texts(askMessages);
    expect(all.length).toBeGreaterThan(20);

    expect(all.filter(([, text]) => NAME.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('the sources of the user guide do not name it, not even in an address', () => {
    const files = readdirSync(GUIDE_SOURCES_DIR).filter((name) => name.endsWith('.md'));
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((name) => NAME.test(name))).toEqual([]);

    const named = files.flatMap((name) => lines(join(GUIDE_SOURCES_DIR, name))).filter(([, line]) => NAME.test(line));
    expect(named.map(([where, line]) => `${where}: ${line}`)).toEqual([]);
  });

  it('the generated pages of the user guide do not name it, not even in an address', () => {
    const files = readdirSync(GUIDE_PAGES_DIR).filter((name) => /\.(html|json|js|md|txt)$/.test(name));
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((name) => NAME.test(name))).toEqual([]);

    const named = files.flatMap((name) => lines(join(GUIDE_PAGES_DIR, name))).filter(([, line]) => NAME.test(line));
    expect(named.map(([where, line]) => `${where}: …${line.slice(Math.max(0, line.search(NAME) - 60), line.search(NAME) + 60)}…`)).toEqual([]);
  });
});

/**
 * Same decision: a host always reads «il tuo channel manager» («dal tuo», «al tuo», «nel tuo»…), never «il channel manager» or «il gestionale
 * dei canali». «un channel manager» stays: it speaks of channel managers in general. «Channel Manager» with a capital M is the module of the
 * plans in the price list, not the host's own service.
 */
const IT_NOT_YOURS = /\b(?:[Ii]l|[Dd]al|[Dd]el|[Aa]l|[Nn]el|[Ss]ul|[Cc]ol|[Ll]o)\s+[Cc]hannel manager\b|\bgest(?:ionale|ore) dei canali\b/;
const EN_NOT_YOURS = /\b[Tt]he [Cc]hannel[- ]manager\b/;

/** Staff console (where «il channel manager» is accepted) and the public site (where «Channel Manager» is CasaZen's own feature). */
const NOT_HOST_TEXT = ['admin.', 'activationStaff.', 'istatRegions.', 'preparationChoice.', 'complianceJurisdiction.', 'onboardingPlan.assist.', 'site.'];

function hostTexts(locale: 'it' | 'en'): Array<[string, string]> {
  const all = texts(JSON.parse(readFileSync(join(LOCALES_DIR, `${locale}.json`), 'utf8')));
  return all.filter(([key]) => !NOT_HOST_TEXT.some((prefix) => key.startsWith(prefix)));
}

describe('a host reads «il tuo channel manager»', () => {
  it('it.json: no host text says «il channel manager»', () => {
    const all = hostTexts('it');
    expect(all.filter(([, text]) => text.includes('tuo channel manager')).length).toBeGreaterThan(100);

    expect(all.filter(([, text]) => IT_NOT_YOURS.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('en.json: no host text says «the channel manager»', () => {
    const all = hostTexts('en');
    expect(all.filter(([, text]) => /your channel manager/i.test(text)).length).toBeGreaterThan(100);

    expect(all.filter(([, text]) => EN_NOT_YOURS.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('the answers of the assistant say it too', () => {
    expect(texts(askMessages.it).filter(([, text]) => IT_NOT_YOURS.test(text))).toEqual([]);
    expect(texts(askMessages.en).filter(([, text]) => EN_NOT_YOURS.test(text))).toEqual([]);
  });

  it('the sources of the user guide say it too', () => {
    const files = readdirSync(GUIDE_SOURCES_DIR).filter((name) => name.endsWith('.md'));
    const found = files.flatMap((name) => lines(join(GUIDE_SOURCES_DIR, name))).filter(([, line]) => IT_NOT_YOURS.test(line));
    expect(found.map(([where, line]) => `${where}: …${line.slice(Math.max(0, line.search(IT_NOT_YOURS) - 40), line.search(IT_NOT_YOURS) + 60)}…`)).toEqual([]);
  });

  it('the pattern flags «il channel manager» and lets «il tuo channel manager» and «un channel manager» pass', () => {
    expect(IT_NOT_YOURS.test('Il channel manager ha rifiutato la richiesta.')).toBe(true);
    expect(IT_NOT_YOURS.test('Quota del channel manager')).toBe(true);
    expect(IT_NOT_YOURS.test('Date già occupate sul gestionale dei canali')).toBe(true);
    expect(IT_NOT_YOURS.test('Il tuo channel manager ha rifiutato la richiesta.')).toBe(false);
    expect(IT_NOT_YOURS.test('Per ridurre il rischio usa un channel manager.')).toBe(false);
    expect(IT_NOT_YOURS.test('Host Base include il Channel Manager.')).toBe(false);
    expect(EN_NOT_YOURS.test('Use the channel-manager version')).toBe(true);
    expect(EN_NOT_YOURS.test('Your channel manager refused the request.')).toBe(false);
  });
});
