import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BULLET_LIST, DIVIDER, H1, H2, H3, NUMBERED_LIST, QUOTE, TEXT, filterAndRankItems } from '@react-email/editor/ui';
import i18n from '@/i18n/config';
import { SlashCommandList } from '../slash-menu';
import { slashItemsOf } from '../slash-items';

const LIBRARY_TITLES = ['Text', 'Title', 'Subtitle', 'Heading', 'Bullet List', 'Numbered List', 'Quote', 'Divider', 'Code', 'Button', 'Section'];

describe('the slash menu of the studio editor', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([
    ['it', 'Elenco puntato', 'Testo', 'Struttura'],
    ['en', 'Bulleted list', 'Text', 'Layout'],
  ])('has the blocks in the language of the app (%s), each with the library command', async (language, bullet, textCategory, layoutCategory) => {
    await i18n.changeLanguage(language);
    const items = slashItemsOf(i18n.t);

    expect(items.map((item) => item.title)).toContain(bullet);
    expect(items.map((item) => item.category)).toEqual([...Array(7).fill(textCategory), layoutCategory]);
    if (language === 'it') expect(items.some((item) => LIBRARY_TITLES.includes(item.title))).toBe(false);
    items.forEach((item, index) => expect(item.command).toBe([TEXT, H1, H2, H3, BULLET_LIST, NUMBERED_LIST, QUOTE, DIVIDER][index].command));
  });

  it('offers no code, button, section or columns', () => {
    const titles = slashItemsOf(i18n.t).map((item) => item.description + item.title).join(' ');
    expect(titles).not.toMatch(/codice|code|pulsante|button|colonne|columns|sezione|section/i);
  });

  it('finds the lists with the Italian and the English word', () => {
    const items = slashItemsOf(i18n.t);
    expect(filterAndRankItems(items, 'elenco').map((item) => item.title)).toEqual(['Elenco puntato', 'Elenco numerato']);
    expect(filterAndRankItems(items, 'list').map((item) => item.title)).toEqual(expect.arrayContaining(['Elenco puntato', 'Elenco numerato']));
    expect(filterAndRankItems(items, 'separatore').map((item) => item.title)).toEqual(['Separatore']);
  });

  it('says when nothing matches, groups by category and marks the selected block', () => {
    const items = slashItemsOf(i18n.t);
    const { rerender } = render(<SlashCommandList items={[]} query="xyz" selectedIndex={0} onSelect={() => undefined} />);
    expect(screen.getByText('Nessun risultato')).toBeInTheDocument();

    rerender(<SlashCommandList items={items} query="" selectedIndex={7} onSelect={() => undefined} />);
    expect(screen.getByRole('group', { name: 'Testo' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Struttura' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Separatore/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: /Elenco puntato/ })).toHaveAttribute('aria-selected', 'false');
  });

  it('lifts its floating wrapper above the dialog and lets it take the pointer', () => {
    const wrapper = document.createElement('div');
    document.body.appendChild(wrapper);
    render(<SlashCommandList items={slashItemsOf(i18n.t)} query="" selectedIndex={0} onSelect={() => undefined} />, { container: wrapper });
    expect(wrapper.style.zIndex).toBe('60');
    expect(wrapper.style.pointerEvents).toBe('auto');
  });
});
