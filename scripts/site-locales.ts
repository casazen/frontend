import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const MODULE_ID = 'virtual:site-locales';
const RESOLVED_ID = `\0${MODULE_ID}`;

/**
 * `virtual:site-locales`: only the `site` subtree of the Italian and English resources. The public pages import it instead of
 * the locale files, which the app imports whole: a JSON module shared by both entries ends up in a common chunk, and every
 * static page would download the texts of the whole app (megabytes) to show a few hundred lines.
 */
export function siteLocales(): Plugin {
  const files = { it: 'src/i18n/locales/it.json', en: 'src/i18n/locales/en.json' } as const;
  let root = process.cwd();
  return {
    name: 'casazen-site-locales',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : undefined;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const subtrees = await Promise.all(
        Object.entries(files).map(async ([language, file]) => {
          const path = resolve(root, file);
          this.addWatchFile(path);
          const { site } = JSON.parse(await readFile(path, 'utf8')) as { site: unknown };
          return `export const ${language}Site = ${JSON.stringify(site)};`;
        }),
      );
      return subtrees.join('\n');
    },
  };
}
