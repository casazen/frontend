import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, AA_TEXT_CONTRAST } from '@/lib/public-site-colors';
import { SITE_STYLE_IDS } from '@/lib/supplier-site/style-config';

type Rule = { tokens: Record<string, string>; body: string };

function parseRules(css: string): Map<string, Rule> {
  const rules = new Map<string, Rule>();
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;/g, '');
  for (const match of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selectorList, body] = match;
    for (const selector of selectorList.split(/,(?![^(]*\))/).map((s) => s.trim())) {
      const rule = rules.get(selector) ?? { tokens: {}, body: '' };
      for (const declaration of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        rule.tokens[declaration[1]] = declaration[2].trim();
      }
      rule.body += body;
      rules.set(selector, rule);
    }
  }
  return rules;
}

const rules = parseRules(readFileSync(resolve(process.cwd(), 'src/styles/supplier-site.css'), 'utf8'));
const CASAZEN = "html[data-public-tokens='casazen'] :is(.vz, .vz-dialog)";
const COLOUR_TOKENS = ['--vz-bg', '--vz-surface', '--vz-surface-2', '--vz-surface-3', '--vz-line', '--vz-line-strong', '--vz-text', '--vz-muted', '--vz-cta', '--vz-cta-hover', '--vz-cta-ink', '--vz-cta-soft'];

describe('supplier-site.css with publicSiteTokens (board 69)', () => {
  it('CasazenTokens_SetOnlyRadiiAndShadows_SoTheSupplierStyleKeepsItsColours', () => {
    const tokens = rules.get(CASAZEN)?.tokens ?? {};
    expect(tokens['--vz-btn-r']).toBe('6px');
    expect(tokens['--vz-r-lg']).toBe('10px');
    for (const token of COLOUR_TOKENS) expect(tokens).not.toHaveProperty(token);
    expect(rules.get("html[data-public-tokens='casazen'] .vz .vl-chip[aria-current]")).toBeUndefined();
  });

  it('CasazenNav_MarksTheCurrentPageWithTheStyleColour', () => {
    const body = rules.get("html[data-public-tokens='casazen'] .vz .vz-nav a[aria-current]")?.body ?? '';
    expect(body).toContain('var(--vz-cta)');
    expect(body).toContain('var(--vz-cta-ink)');
  });

  it.each(SITE_STYLE_IDS)('Style_%s_KeepsTheAaPairsTheShowcaseShowsWithTheCasazenStructure', (style) => {
    const tokens = rules.get(`.vz[data-vz-style='${style}']`)?.tokens ?? {};
    expect(contrastRatio('#ffffff', tokens['--vz-cta'])).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    expect(contrastRatio(tokens['--vz-cta-ink'], tokens['--vz-surface'])).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    expect(contrastRatio(tokens['--vz-text'], tokens['--vz-bg'])).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    expect(contrastRatio(tokens['--vz-muted'], tokens['--vz-surface'])).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });
});
