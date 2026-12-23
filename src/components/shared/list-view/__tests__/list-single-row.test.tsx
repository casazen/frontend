import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { ListDefinition } from '../list-types';
import { stayList, type Stay } from './list-fixtures';
import { addressNow, pretendToBeAPhone, renderList } from './list-harness';

const singleRow = (overrides: Partial<ListDefinition<Stay>> = {}): ListDefinition<Stay> => ({ ...stayList(), singleRow: true, ...overrides });
const openFilters = async () => {
  fireEvent.click(screen.getByTestId('list-filters-button'));
  return within(await screen.findByTestId('list-filters-panel'));
};

describe('ListView with a single row of filters (staff boards)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('it');
  });

  it('keeps the search and the pills in sight and everything else in «Filtri»', async () => {
    renderList({ list: singleRow() });
    expect(screen.queryByTestId('list-more-button')).toBeNull();
    expect(screen.queryByTestId('list-views-button')).toBeNull();
    const panel = await openFilters();
    for (const id of ['list-views-button', 'list-columns-button', 'list-sort-button', 'list-export']) expect(panel.getByTestId(id)).toBeVisible();
  });

  it('opens the columns from «Filtri» and saves a view', async () => {
    renderList({ list: singleRow() });
    fireEvent.click((await openFilters()).getByTestId('list-columns-button'));
    expect(await screen.findByTestId('list-columns-dialog')).toBeVisible();
    fireEvent.keyDown(screen.getByTestId('list-columns-dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('list-columns-dialog')).toBeNull());

    fireEvent.click((await openFilters()).getByTestId('list-views-button'));
    fireEvent.click(within(await screen.findByTestId('list-views-dialog')).getByRole('button', { name: i18n.t('listView.views.saveItem') }));
    expect(await screen.findByTestId('list-save-view-dialog')).toBeVisible();
  });

  it('reads and writes a filter under the name other pages link to', async () => {
    const list = singleRow({ filters: [{ type: 'select', id: 'org', param: 'orgId', label: 'Workspace', options: () => [], test: () => true }] });
    renderList({ list, initial: '/app/admin/users?orgId=org-1' });
    expect(screen.getByTestId('list-filters-button')).toHaveTextContent('Filtri · 1');
    const panel = await openFilters();
    expect(panel.getByRole('combobox')).toHaveValue('org-1');
    fireEvent.click(panel.getByRole('button', { name: i18n.t('listView.filters.clear') }));
    expect(addressNow()).toBe('');
  });

  it('keeps the quick filter under the name other pages link to, and says a few words after the pills', () => {
    const [first, second] = stayList().chips!;
    renderList({ list: singleRow({ chipParam: 'result', defaultChip: first.id, chips: [{ ...first, hidden: true }, second], filterNote: 'Aggiornato ora' }), initial: `/app/admin/jobs?result=${second.id}` });
    const pills = within(screen.getByTestId('list-chips')).getAllByRole('button');
    expect(pills).toHaveLength(1);
    expect(pills[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Aggiornato ora')).toBeVisible();
    fireEvent.click(pills[0]);
    expect(pills[0]).toHaveAttribute('aria-pressed', 'false');
    expect(addressNow()).toBe('');
  });

  it('goes to the row before and after from the panel, with the arrows and with K and J', async () => {
    const detail = { title: (row: Stay) => row.id, eyebrow: () => 'Soggiorni · dettaglio', render: () => <input aria-label="nota" /> };
    renderList({ list: singleRow({ detail }) });
    const [first] = screen.getAllByRole('rowheader');
    fireEvent.click(within(first).getByRole('button'));
    const panel = await screen.findByTestId('list-detail-panel');
    const title = () => within(panel).getByRole('heading').textContent;
    const start = title();
    expect(within(panel).getByRole('button', { name: 'Precedente (K)' })).toBeDisabled();
    fireEvent.click(within(panel).getByRole('button', { name: 'Successivo (J)' }));
    expect(title()).not.toBe(start);
    fireEvent.keyDown(within(panel).getByLabelText('nota'), { key: 'k' });
    expect(title()).not.toBe(start);
    fireEvent.keyDown(panel, { key: 'k' });
    expect(title()).toBe(start);
  });

  describe('on a phone', () => {
    let restore: () => void;
    beforeEach(() => { restore = pretendToBeAPhone(); });
    afterEach(() => restore());

    it('puts the main action of a row in «⋯»', async () => {
      renderList({ list: singleRow({ primaryAction: () => ({ label: 'Gestisci' }), menu: () => [] }) });
      const cards = screen.getByRole('list', { name: 'Stays' });
      expect(within(cards).queryByRole('button', { name: 'Gestisci' })).toBeNull();
      fireEvent.keyDown(within(cards).getAllByRole('button', { name: /Altre azioni/ })[0], { key: 'Enter' });
      expect(await screen.findByRole('menuitem', { name: 'Gestisci' })).toBeVisible();
    });
  });
});
