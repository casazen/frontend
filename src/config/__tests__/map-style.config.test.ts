import { describe, expect, it } from 'vitest';
import { DEFAULT_MAP_STYLE_URL, resolveMapStyleUrl } from '../map-style.config';

describe('resolveMapStyleUrl', () => {
  it.each([
    ['https://tiles.example.com/styles/bright', 'https://tiles.example.com/styles/bright'],
    ['  https://tiles.example.com/style.json  ', 'https://tiles.example.com/style.json'],
    ['/map/style.json', '/map/style.json'],
  ])('resolveMapStyleUrl_%s_IsUsed', (value, expected) => {
    expect(resolveMapStyleUrl(value)).toBe(expected);
  });

  it.each([undefined, '', '   ', 'http://tiles.example.com/style.json', '//tiles.example.com/style.json', 'javascript:alert(1)', 42])(
    'resolveMapStyleUrl_%s_FallsBackToOpenFreeMap',
    (value) => {
      expect(resolveMapStyleUrl(value)).toBe(DEFAULT_MAP_STYLE_URL);
    },
  );
});
