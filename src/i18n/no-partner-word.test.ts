import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { askMessages } from '@/i18n/ask-messages';

// Editorial rule of the user texts: an outside company is a «servizio esterno» / «external service», never a «partner», also in a product
// name. Keys, routes and test ids keep their technical name: only what a person reads is checked here. «Design Partner» is the name of
// CasaZen's own customer programme, not an outside company, so that exact name is allowed.
const WORD = /(?<!design )partner/i;

// `copre` lists the routes of a page and `fonte_codice` its source files: the generator never shows them to a person.
const UNPUBLISHED_FIELD = /^(?:copre|fonte_codice):/;

const ROOT = process.cwd();
const LOCALES_DIR = resolve(ROOT, 'src/i18n/locales');
const GUIDE_SOURCES_DIR = resolve(ROOT, 'guida/contenuti');

function texts(node: unknown, path = ''): Array<[string, string]> {
  if (typeof node === 'string') return [[path, node]];
  if (Array.isArray(node)) return node.flatMap((item, index) => texts(item, `${path}[${index}]`));
  if (node !== null && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => texts(value, path ? `${path}.${key}` : key));
  }
  return [];
}

const LOCALE_FILES = readdirSync(LOCALES_DIR).filter((name) => name.endsWith('.json'));

describe('no «partner» in the texts', () => {
  it.each(LOCALE_FILES)('%s: no value says it', (name) => {
    const all = texts(JSON.parse(readFileSync(join(LOCALES_DIR, name), 'utf8')));
    expect(all.length).toBeGreaterThan(0);

    expect(all.filter(([, text]) => WORD.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('the answers of the assistant do not say it', () => {
    const all = texts(askMessages);
    expect(all.length).toBeGreaterThan(20);

    expect(all.filter(([, text]) => WORD.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('the sources of the user guide do not say it', () => {
    const files = readdirSync(GUIDE_SOURCES_DIR).filter((name) => name.endsWith('.md'));
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((name) => WORD.test(name))).toEqual([]);

    const said = files.flatMap((name) =>
      readFileSync(join(GUIDE_SOURCES_DIR, name), 'utf8')
        .split('\n')
        .map((line, index) => [`${name}:${index + 1}`, line])
        .filter(([, line]) => !UNPUBLISHED_FIELD.test(line) && WORD.test(line)),
    );
    expect(said.map(([where, line]) => `${where}: ${line}`)).toEqual([]);
  });
});
