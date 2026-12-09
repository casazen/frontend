import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SITE = join(process.cwd(), 'src/site');
const STYLES = join(SITE, 'styles');

const MOTION_ALLOWED = /@media[^{]*prefers-reduced-motion:\s*no-preference/;

function stylesheets(): string[] {
  const own = readdirSync(STYLES)
    .filter((name) => name.endsWith('.css'))
    .map((name) => join('styles', name));
  return ['site.css', ...own];
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function animationsOutsideNoPreference(css: string): string[] {
  const blocks: string[] = [];
  const offending: string[] = [];
  let prelude = '';
  for (const char of stripComments(css)) {
    if (char === '{') {
      blocks.push(prelude.trim());
      prelude = '';
    } else if (char === '}') {
      blocks.pop();
      prelude = '';
    } else if (char === ';') {
      const declaration = prelude.trim();
      const animates = /^animation(-name)?\s*:/.test(declaration) && !/:\s*none\s*(!important)?$/.test(declaration);
      if (animates && !blocks.some((block) => MOTION_ALLOWED.test(block))) offending.push(declaration);
      prelude = '';
    } else {
      prelude += char;
    }
  }
  return offending;
}

describe('site motion', () => {
  it.each(stylesheets())('%s_hasNoInfiniteAnimation', (name) => {
    expect(stripComments(readFileSync(join(SITE, name), 'utf8'))).not.toMatch(/\binfinite\b/);
  });

  it.each(stylesheets())('%s_animatesOnlyWithoutAReducedMotionPreference', (name) => {
    expect(animationsOutsideNoPreference(readFileSync(join(SITE, name), 'utf8'))).toEqual([]);
  });

  it('siteCss_keepsNoneOfTheRetiredLoopsOfTheOldHero', () => {
    const css = stripComments(readFileSync(join(SITE, 'site.css'), 'utf8'));
    expect(css).not.toMatch(/@keyframes\s+cz-(orbit|float|glow)/);
    expect(css).not.toMatch(/\.cz-(3d-(scene|screen|chip|core|carousel|stage)|day)\b/);
  });

  it('animationsOutsideNoPreference_findsAnAnimationOutsideTheMediaQuery', () => {
    expect(animationsOutsideNoPreference('.a { animation: spin 1s; }')).toEqual(['animation: spin 1s']);
    expect(animationsOutsideNoPreference('@media (prefers-reduced-motion: no-preference) { .a { animation: spin 1s; } }')).toEqual([]);
    expect(animationsOutsideNoPreference('.a { animation: none; }')).toEqual([]);
  });
});
