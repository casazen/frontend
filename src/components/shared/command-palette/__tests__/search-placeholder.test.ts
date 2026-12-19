import { describe, expect, it } from 'vitest';
import { searchPlaceholderKey } from '../search-placeholder';

describe('searchPlaceholderKey', () => {
  it.each([
    ['admin', 'admin.dashboard.search'],
    ['long-rent', 'commandPalette.placeholderLongRent'],
    ['short-rent', 'commandPalette.placeholder'],
    [undefined, 'commandPalette.placeholder'],
  ] as const)('SearchPlaceholder_%s_NamesWhatTheAreaFinds', (context, key) => {
    expect(searchPlaceholderKey(context)).toBe(key);
  });
});
