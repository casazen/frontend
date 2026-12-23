# ListView, the unified list (UI-14)

One component for every list of the product: a table where there is room and cards on a phone, one row of
filters (a search, the states as pills with their number, one «Filtri» button), views the person can save, columns and order to
choose, a CSV of what is on the screen, rows
that can be selected for actions on many, the swipe of a card, a detail drawer, and a board of columns by state. A screen is
**configuration**: you describe the entity once with `defineList` and hand it to `<ListView>`.

It is built on `DataView` (`components/ui/data-view.tsx`: the table, the cards, `aria-sort`, the selection, the placeholders)
and on the primitives of UI-07 and UI-11 (`Dialog` that is a sheet on a phone, `ConfirmationDialog`, `toastUndo`,
`StatusBadge`). Nothing else was added: no dependency, no CSS file.

| File | What it is |
|---|---|
| `list-types.ts` | the types: `ListDefinition`, `ListColumn`, `ListChip`, `ListFilter`, `ListBulkAction`, `ListBoard`, ... |
| `define-list.ts` | `defineList(definition)`: returns it, and fails early on a definition that does not hold (more than 5 default columns, or 7 with `wideDefaultColumns`, repeated ids, a default chip that does not exist...) |
| `list-state.ts`, `use-list-state.ts` | the state in the address (`useListState`), pure parse and write functions |
| `list-data.ts` | search, quick filter, filters, sort of the rows (client mode) |
| `list-csv.ts` | the CSV (quotes, BOM, `;` for Italian, protection from formulas) |
| `saved-views.ts`, `use-saved-views.ts` | the views a person saves, in `localStorage` (versioned, limited, per person and area) |
| `list-view.tsx` | the component |
| `list-toolbar.tsx`, `list-panels.tsx`, `list-card.tsx`, `list-board.tsx`, `list-bulk-bar.tsx`, `list-pagination.tsx`, `list-row-actions.tsx` | its parts |
| `use-swipe.ts`, `use-board-drag.ts` | the gestures, in pointer events |

The page `/dev/list-view` (dev server only, `npm run dev:demo`) shows every part on made-up stays. The first real page that uses
it is the list of guests (`features/guests/guests-list.ts`, `guests-page.tsx`).

## An example: the list of guests (rows from a server)

```tsx
// features/guests/guests-list.ts
export function useGuestsList() {
  const { t } = useTranslation();

  // The definition is built where `t` is at hand and kept until the language changes: every text in it is already translated.
  return useMemo(
    () =>
      defineList<GuestSummary>({
        key: 'guests', // names the saved views and the file of the CSV
        title: t('guests.title'),
        rowKey: (guest) => guest.id,
        rowLabel: (guest) => `${guest.firstName} ${guest.lastName}`, // for a screen reader: its checkbox, its menu
        columns: [
          // At most five `default` columns (or `always`); the others are for the person to add. `priority` is for the card of a phone.
          { id: 'name', label: t('guests.anagrafica'), default: true, always: true, rowHeader: true, priority: 1, render: fullName },
          { id: 'email', label: t('guests.email'), default: true, priority: 2, render: (guest) => guest.email },
          { id: 'city', label: t('guests.city'), default: true, priority: 3, render: (guest) => guest.city || '—', csv: (guest) => guest.city },
          { id: 'phone', label: t('guests.phone'), render: (guest) => guest.phoneNumber || '—' }, // optional
        ],
        search: { label: t('guests.search'), placeholder: t('guests.search') },
        primaryAction: (guest) => ({ label: t('guests.viewDetails'), href: `/app/short-rent/guests/${guest.id}` }), // always in sight
        rowHref: (guest) => `/app/short-rent/guests/${guest.id}`, // the name is the link, and a click on the row goes there
        bulk: ['export'], // `'export'` is the built-in CSV of the selected rows
        empty: { icon: Users, title: t('guests.title'), description: t('guests.empty') },
      }),
    [t],
  );
}
```

```tsx
// features/guests/guests-page.tsx — the page asks the API with the state of the list, which is in the address
const list = useGuestsList();
const { state } = useListState(list); // `q`, `page`, the chip, the filters, the order: read from the address, nothing else
const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
  queryKey: ['guests', { search: state.q.trim(), page: state.page }],
  queryFn: () => guestsApi.getAll({ search: state.q.trim() || undefined, page: state.page, pageSize: 20 }),
  placeholderData: keepPreviousData, // the last rows stay, a little dimmed, while the next ones come
});

<ListView
  list={list}
  mode="server" // the server searches, filters, sorts and pages: the list shows the rows it is given as they are
  rows={data?.items ?? []}
  totalCount={data?.totalCount}
  pageSize={20}
  isLoading={isLoading}
  isRefreshing={isPlaceholderData}
  isError={isError}
  error={error}
  onRetry={() => void refetch()}
  viewsScope={useListViewsScope()} // whose saved views these are (the person and the area); without it the list offers none
  testId="guest-list"
/>;
```

A list whose rows are all in memory is `mode="client"` (the default): the list does the search (accents and capitals do not
matter, every word must be there), the quick filter, the filters and the order itself, from the `test`, `sort` and `search.text`
of the definition.

## What a definition can say

| Part | What it does |
|---|---|
| `columns` | `id`, `label`, `render(row, cell)`, `sort`, `default`, `always`, `priority`, `cardStatus`, `align`, `rowHeader`, `csv`. A column that wants only the name to be the link writes `render: (row, cell) => cell.open(<b>{row.name}</b>)`; a `rowHeader` that does not is wholly the link (a keyboard can always open a row). The state of a row is a `StatusBadge` (icon, word and color: never the color alone), and a column made of components wants a `csv` |
| `chips` | the states; one is always on. Each pill has its number: in `client` mode it is counted on the rows, in `server` mode it comes from `chipCounts` of `<ListView>` and is left out when the API does not give it. `urgent: true` says to a screen reader that the number needs attention. `defaultChip` starts the list from another than the first; `allChip` says which chip is "everything" when it is not the first (the list is narrowed down on any other, and "Azzera i filtri" goes back to it) |
| `filters` | `select`, `multi` and `date` (a range); their `options` are a list or drawn from the rows. The panel says how many results the choice gives (client mode) |
| `views` | views that come with the list; the person's own are kept in the browser |
| `primaryAction`, `menu` | the one thing to do about a row, always in sight; the rest in "⋯". An action with `external: true` (a map) opens its `href` in another tab |
| `bulk` | actions on the selected rows. `confirm` asks first (destructive), `undo` offers "Annulla" with a toast after it. `run` may answer `{ title, description?, tone? }` to replace the default line of the toast when some rows went through and some did not (the page then tells which). `opensPanel` only opens something of the page on the rows: they stay selected and no toast is shown. `'export'` is the built-in CSV |
| `card`, `swipe` | the card of a phone when the priorities of the columns are not enough; what a swipe to the right and to the left does (the same actions are put in the menu of the row: **a gesture is never the only way**) |
| `detail` | the drawer that opens on a row. Either a slot of the list (a sheet from the bottom on a phone): `render(row)`, state of the list. Or **the global drawer of the shell** (UI-15): `{ drawerKind: 'booking' }`, with `drawerId: (row) => …` when the key of the row is not an id an address can carry. Then the row opens the kind that a feature registered, the address says it (`?detail=booking:3f2a`, so it can be shared and Back closes it), and the same drawer opens from outside the list too (Home, Calendar). See `components/shared/detail-drawer/README.md` |
| `board` | the columns by state: `columns` (which rows are in each), `onMove(row, to, from)` that answers `{ ok: false, title, reason }` to say why a move is not allowed |
| `rowTone` | `urgent` (a bar at the start of the row) or `done` (quieter) |
| `cardsSelectable` | the boxes are on the cards of a phone too, with no «select» mode to turn on first |
| `onRowOpen` | the page opens the row in a panel of its own, also used for a new record |
| `csv`, `cardsUntil`, `countLabel`, `empty`, `noResults` | the file name and separator (or `false`), the width under which the table is cards, the words for "12 guests", the empty states |

## One row of filters

`list-toolbar.tsx` lays the filters out with `components/shared/filter-row.tsx` (`FilterRow`, `FilterPill`, `FilterSearchInput`,
`FiltersMenu`), the same row of the pages that are not a `ListView`: search | states | «Filtri». The `filterStart` prop of `<ListView>` puts a page control, such as the month, at the start of the row; `filterPills` replaces the pills of `chips` when each state is a different read. Everything else (filters, views,
columns, order, export, "Azzera i filtri", the selection of rows on a phone) is inside the panel that «Filtri» opens: a popover,
or a sheet on a phone. The number on «Filtri» says how many filters are on. On a phone the pills go to a second line, which
scrolls. Do not add a second row, labelled selects or tags above a list.

## The lists of the staff console

In `client` mode `pageSize` splits the rows in pages; «select all» takes the rows of every page.

`singleRow: true` gives the look of the staff boards: the search, the pills with their counts and «Filtri» in one row, with the
views, the columns, the order and the CSV inside «Filtri»; on a phone the rows are compact and the main action goes in "⋯" (unless
it has `onPhone`). `detail.eyebrow` puts the head of those boards on the panel, with the arrows (K and J) to the next row. A page that
has no list takes the same row with `<FilterBar>`, the same panel with `<ListPanel eyebrow nav>` and its cards with `<PanelSection>`.
A filter other pages already link to keeps its own name in the address with `param`, the quick filter with `chipParam`. A single pill
to press and release is a chip next to a `hidden` one; `filterNote` is a few words after the pills.
`<ListView notice>` puts a note of the page between that row and the rows.

## The state is in the address

| Part | Parameter | Example |
|---|---|---|
| search | `q` | `?q=rossi` |
| quick filter | `chip` (not written when it is the default one) | `?chip=pending` |
| filters | `f_<id>`: a value, `a,b` for a multiple one, `from..to` for a range | `?f_channel=airbnb,direct&f_arrival=2026-10-01..2026-10-31` |
| order | `sort=<column>:<asc\|desc>` | `?sort=total:desc` |
| columns | `cols=<ids>` | `?cols=guest,email` |
| layout | `view=board` | |
| page | `page` (from 2) | `?page=2` |

What is not asked for is the default and is not written, so the plain address is the plain list; what is not valid is ignored;
the parameters that are not the list's (`propertyId`, `tab`, `detail` of the global drawer) are left alone. Each change adds a step to the history (Back gives
the view before), except a search being typed, which makes one step for the whole word. `useListReturn` remembers the list, so
the way back from a page of detail leads to the list as it was left (an open drawer is not part of it).

## Rules the list keeps for you

- **Five columns at most by default** (`defineList` throws on six): what is secondary goes under the first column or in the
  detail. Columns the data does not have are not defined, and not made up (see the comment in `guests-list.ts`).
- **Every state is reachable and says what to do:** loading (the placeholders of UI-02), failed (with "Riprova"), empty (explains
  and offers the action), nothing found ("Azzera i filtri").
- **Touch:** every control is 44 px on a touch screen; the table is cards under `cardsUntil`; the filters are a sheet from the
  bottom; nothing sticks out at 360 or 390 px, even with wider letters.
- **Accessibility:** a table with a caption and `aria-sort`, a `rowheader`, the checkboxes named after the row, the number of
  results and the actions announced (`role="status"`), the focus given back to the button that opened a panel, the menu of a row
  for what a swipe does, the keyboard for "Sposta in…". Tested with axe in jsdom and in a browser.
- **CSV:** made in the browser from the rows and columns on the screen; every cell is quoted; a cell that starts with `= + - @`,
  a tab or a CR is written with a `'` in front (a guest's name cannot run a formula in Excel); BOM for UTF-8; `;` and the
  decimal comma in Italian. A column made of components wants a `csv`.
- **Saved views:** only in the browser (`localStorage`, key with the version, the person and the area, at most 12 per list, 40
  characters a name); a stored value that is not valid is ignored; nothing is sent anywhere.

## Not here (yet)

Two lists on one page (the parameters of the address are not namespaced: one list for each address, as for each route), adoption
in the other lists (the areas decide it list by list), views saved on the server, a calendar, the global search, a dark theme,
and a drag of a card with a finger (a phone moves a card with its menu).
