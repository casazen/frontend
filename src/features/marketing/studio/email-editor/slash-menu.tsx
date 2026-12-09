import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { SlashCommand, filterAndRankItems, type SlashCommandItem, type SlashCommandRenderProps } from '@react-email/editor/ui';
import { slashItemsOf } from './slash-items';

function groupsOf(items: SlashCommandItem[]): { category: string; entries: { item: SlashCommandItem; index: number }[] }[] {
  const groups: { category: string; entries: { item: SlashCommandItem; index: number }[] }[] = [];
  items.forEach((item, index) => {
    const group = groups.find((candidate) => candidate.category === item.category);
    if (group) group.entries.push({ item, index });
    else groups.push({ category: item.category, entries: [{ item, index }] });
  });
  return groups;
}

export function SlashCommandList({ items, query, selectedIndex, onSelect }: SlashCommandRenderProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement | null>(null);
  // The library portals the menu into the body: lifted above the modal dialog of the studio, and clickable although the dialog turns the
  // pointer events of the page off.
  const attach = useCallback((node: HTMLDivElement | null) => {
    listRef.current = node;
    const floating = node?.parentElement;
    if (floating && floating !== document.body) {
      floating.style.zIndex = '60';
      floating.style.pointerEvents = 'auto';
    }
  }, []);
  useLayoutEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedIndex]);

  const groups = query.trim().length > 0 ? [{ category: null, entries: items.map((item, index) => ({ item, index })) }] : groupsOf(items);
  return (
    // The press must not reach the dialog underneath, which would take a press outside its content as a request to close.
    <div ref={attach} data-re-slash-command="" onPointerDown={(event) => event.stopPropagation()}>
      {items.length === 0 ? (
        <div data-re-slash-command-empty="">{t('marketingHub.studio.editor.slash.noResults')}</div>
      ) : (
        <div data-re-slash-command-scroll="" role="listbox" aria-label={t('marketingHub.studio.editor.slash.label')}>
          {groups.map((group) => (
            <div key={group.category ?? 'results'} role="group" aria-label={group.category ?? undefined}>
              {group.category ? (
                <div data-re-slash-command-category="" aria-hidden="true">
                  {group.category}
                </div>
              ) : null}
              {group.entries.map(({ item, index }) => (
                <button
                  key={item.title}
                  type="button"
                  role="option"
                  aria-selected={index === selectedIndex}
                  data-re-slash-command-item=""
                  data-selected={index === selectedIndex || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelect(index)}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EditorSlashMenu() {
  const { t } = useTranslation();
  const items = useMemo(() => slashItemsOf(t), [t]);
  return (
    <SlashCommand items={items} filterItems={(list, query) => filterAndRankItems(list, query)}>
      {(props) => <SlashCommandList {...props} />}
    </SlashCommand>
  );
}
