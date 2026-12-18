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

/**
 * Technical names a person does not read as text: the address of the page of the app that connects the channel manager (a route, listed in
 * `copre` and in the index of the guide) and `fonte_codice`, the source files of a page, which the generator never publishes.
 */
const APP_ROUTE = /\/app\/short-rent\/integrations\/octorate\b/g;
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
    .filter(([, line]) => !UNPUBLISHED_FIELD.test(line))
    .map(([where, line]): [string, string] => [where, line.replace(APP_ROUTE, '')]);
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
