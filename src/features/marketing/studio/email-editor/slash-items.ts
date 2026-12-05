import type { TFunction } from 'i18next';
import { BULLET_LIST, DIVIDER, H1, H2, H3, NUMBERED_LIST, QUOTE, TEXT, type SlashCommandItem } from '@react-email/editor/ui';

const SLASH_BLOCKS = [
  { id: 'text', item: TEXT, category: 'text' },
  { id: 'h1', item: H1, category: 'text' },
  { id: 'h2', item: H2, category: 'text' },
  { id: 'h3', item: H3, category: 'text' },
  { id: 'bulletList', item: BULLET_LIST, category: 'text' },
  { id: 'numberedList', item: NUMBERED_LIST, category: 'text' },
  { id: 'quote', item: QUOTE, category: 'text' },
  { id: 'divider', item: DIVIDER, category: 'layout' },
] as const;

// The array stays in the order of the groups on screen: with a custom list the library neither reorders it nor groups it, and the arrow keys
// move through it as it is. The English words stay among the search terms, so «list» finds a list in any language.
export function slashItemsOf(t: TFunction): SlashCommandItem[] {
  return SLASH_BLOCKS.map(({ id, item, category }) => ({
    ...item,
    title: t(`marketingHub.studio.editor.blocks.${id}`),
    description: t(`marketingHub.studio.editor.descriptions.${id}`),
    category: t(`marketingHub.studio.editor.categories.${category}`),
    searchTerms: [...(item.searchTerms ?? []), item.title.toLowerCase(), ...t(`marketingHub.studio.editor.terms.${id}`).split(',').map((term) => term.trim())],
  }));
}
