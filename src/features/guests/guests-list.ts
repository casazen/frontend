import { createElement, useContext, useMemo } from 'react';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListColumn, ListFilter } from '@/components/shared/list-view/list-types';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { GUEST_LOCALES } from '@/features/checkin/lib/guest-locale';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getCountryOptions } from '@/lib/countries';
import { useSegments } from '@/queries/campaigns';
import { useProperties } from '@/queries/use-properties';
import { GuestName } from './components/guest-name';
import { GuestConsentPill, GuestCountryLanguage, GuestNameWithEmail, GuestStayCell } from './components/guest-list-cells';
import { GUEST_DRAWER_KIND, guestPagePath } from './lib/guest-panel';
import {
  GUEST_GROUP_FILTER,
  GUEST_LIST_CHIPS,
  GUEST_LIST_DEFAULT_SORT,
  GUEST_LIST_OTHER_SORTS,
  guestConsentText,
  guestSpentText,
  guestStayText,
  guestStaysText,
  languageName,
} from './lib/guest-list-insights';
import { formatDate } from '@/lib/utils';
import type { GuestSummary } from '@/types';

const guestPath = (guest: GuestSummary) => guestPagePath(guest.id);
const fullName = (guest: GuestSummary) => `${guest.firstName} ${guest.lastName}`.trim();
const NO_PROPERTIES: readonly { id: string; name: string; shortCode?: string | null }[] = [];
const NO_GROUPS: readonly { id: string; name: string }[] = [];

/** The filter «Gruppo» reads marketing audiences (consent and spend): the server asks `guest.read` and the marketing permission. */
export function useCanFilterGuestGroups(): boolean {
  const insights = useFeatureFlags().flags.guestListInsights === true;
  const workspace = useContext(WorkspaceContext);
  const can = (permission: string) => workspace?.hasPermission('short-rent', permission) === true;
  return insights && can('guest.read') && can('marketing.manage');
}

/**
 * The list of guests in the words of the person. A server pages it and searches it (`POST /api/guests/search`, with the search, page
 * and pageSize in the body), so the list is used in `server` mode.
 *
 * With `guestListInsights` the server also filters, counts and orders the guests (backend `GuestListInsights`): the status pills
 * with their counts, country, language, property and order are sent with the search, and the columns of the mockup show the stays,
 * the next or last stay, the spend and the marketing consent. The order is a filter of the panel, not a column to sort by: the server
 * orders each option in one direction only. `personalDataHidden` (a caller without `guest.read`) drops the e-mail, the phone and the
 * consent, and the rows do not open a guest the person may not read.
 *
 * With `panel` a row opens the guest in the panel over the list (`?detail=guest:<id>`); the page of the guest stays its direct address.
 */
export function useGuestsList({ panel = false, personalDataHidden = false }: { panel?: boolean; personalDataHidden?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const insights = useFeatureFlags().flags.guestListInsights === true;
  const workspace = useContext(WorkspaceContext);
  const canReadProperties = workspace?.hasPermission('short-rent', 'property.read') === true;
  const properties = useProperties({ mode: 'short' }, { enabled: insights && canReadProperties });
  const propertyRows = insights && canReadProperties && Array.isArray(properties.data) ? properties.data : NO_PROPERTIES;
  const canFilterGroups = useCanFilterGuestGroups();
  const segments = useSegments(canFilterGroups);
  const groupRows = canFilterGroups && Array.isArray(segments.data) ? segments.data : NO_GROUPS;
  const language = i18n.language;

  return useMemo(() => {
    const openable = !(insights && personalDataHidden);
    const nameColumn: ListColumn<GuestSummary> = {
      id: 'name', label: t('guests.anagrafica'), default: true, always: true, rowHeader: true, priority: 1,
      render: (guest) => createElement(insights ? GuestNameWithEmail : GuestName, { guest }), csv: fullName,
    };
    const todayColumns: ListColumn<GuestSummary>[] = [
      ...(personalDataHidden ? [] : [{ id: 'email', label: t('guests.email'), default: !insights, priority: 2, render: (guest: GuestSummary) => guest.email || '—', csv: (guest: GuestSummary) => guest.email }]),
      { id: 'city', label: t('guests.city'), default: !insights, priority: 3, render: (guest) => guest.city || '—', csv: (guest) => guest.city },
      { id: 'createdAt', label: t('guests.createdAt'), default: !insights, priority: 4, render: (guest) => formatDate(guest.createdAt) },
      ...(personalDataHidden ? [] : [{ id: 'phone', label: t('guests.phone'), render: (guest: GuestSummary) => guest.phoneNumber || '—', csv: (guest: GuestSummary) => guest.phoneNumber }]),
      { id: 'country', label: t('guests.country'), render: (guest) => guest.country || '—', csv: (guest) => guest.country },
    ];
    const insightColumns: ListColumn<GuestSummary>[] = insights ? [
      {
        id: 'countryLanguage', label: t('guests.insights.columns.countryLanguage'), default: true, priority: 4,
        render: (guest) => createElement(GuestCountryLanguage, { guest }),
        csv: (guest) => [guest.country?.toUpperCase(), languageName(guest.language, language)].filter(Boolean).join(' · '),
      },
      { id: 'stays', label: t('guests.insights.columns.stays'), default: true, priority: 3, render: (guest) => guestStaysText(guest, t), csv: (guest) => guest.staysCount },
      {
        id: 'stay', label: t('guests.insights.columns.stay'), default: true, priority: 2, cardStatus: true,
        render: (guest) => createElement(GuestStayCell, { guest }), csv: (guest) => guestStayText(guest, language),
      },
      {
        id: 'spent', label: t('guests.insights.columns.spent'), default: true, align: 'end', priority: 5,
        render: (guest) => guestSpentText(guest, language, t('guests.insights.mixedCurrencies')),
        csv: (guest) => (typeof guest.totalSpent === 'number' ? guest.totalSpent : guestSpentText(guest, language, t('guests.insights.mixedCurrencies'))),
      },
      ...(personalDataHidden ? [] : [{
        id: 'consent', label: t('guests.insights.columns.consent'), default: true, priority: 6,
        render: (guest: GuestSummary) => createElement(GuestConsentPill, { guest }), csv: (guest: GuestSummary) => guestConsentText(guest, t),
      }]),
    ] : [];
    const sortLabel = (value: string) => t(`guests.insights.sort.${value}`);
    const filters: ListFilter<GuestSummary>[] = insights ? [
      {
        id: 'country', type: 'select', label: t('guests.insights.filters.country'), allLabel: t('guests.insights.filters.allCountries'),
        options: getCountryOptions(language).map((option) => ({ value: option.code, label: `${option.code} ${option.name}` })),
      },
      {
        id: 'language', type: 'select', label: t('guests.insights.filters.language'), allLabel: t('guests.insights.filters.allLanguages'),
        options: GUEST_LOCALES.map((code) => ({ value: code, label: languageName(code, language) })),
      },
      ...(canReadProperties ? [{
        id: 'property', type: 'select' as const, label: t('guests.insights.filters.property'),
        allLabel: t('guests.insights.filters.allProperties', { count: propertyRows.length }),
        // A function, so that an address that names a property keeps it while the properties are still loading.
        options: () => propertyRows.map((property) => ({ value: property.id, label: property.shortCode ? `${property.shortCode} ${property.name}` : property.name })),
      }] : []),
      ...(canFilterGroups ? [{
        id: GUEST_GROUP_FILTER, type: 'select' as const, label: t('guests.insights.filters.group'), allLabel: t('guests.insights.filters.noGroup'),
        options: () => groupRows.map((group) => ({ value: group.id, label: group.name })),
      }] : []),
      {
        id: 'order', type: 'select', label: t('guests.insights.filters.order'), allLabel: sortLabel(GUEST_LIST_DEFAULT_SORT),
        options: GUEST_LIST_OTHER_SORTS.map((value) => ({ value, label: sortLabel(value) })),
      },
    ] : [];

    return defineList<GuestSummary>({
      key: 'guests',
      title: t('guests.title'),
      rowKey: (guest) => guest.id,
      rowLabel: fullName,
      columns: insights ? [nameColumn, ...insightColumns, ...todayColumns] : [nameColumn, ...todayColumns],
      wideDefaultColumns: insights && !personalDataHidden,
      search: { label: t('guests.search'), placeholder: t('guests.search') },
      ...(insights ? {
        chips: GUEST_LIST_CHIPS.map((chip) => ({ id: chip.id, label: t(`guests.insights.chips.${chip.id}`), counted: 'always' as const })),
        filters,
      } : {}),
      card: (guest, columns) => ({
        title: createElement('span', { className: 'flex flex-wrap items-baseline gap-x-3 gap-y-1' },
          createElement('span', { className: 'min-w-0' }, fullName(guest)),
          columns.filter(({ id }) => id !== 'name').map((column) =>
            createElement('span', {
              key: column.id,
              className: 'min-w-0 text-sm font-normal text-muted-foreground [overflow-wrap:anywhere]',
            },
            createElement('span', { className: column.id === 'createdAt' ? 'text-xs' : 'sr-only' }, column.label, ' '),
            column.render(guest, { open: (children) => children })),
          )),
      }),
      ...(openable ? { rowHref: guestPath } : {}),
      ...(panel && openable ? { detail: { drawerKind: GUEST_DRAWER_KIND } } : {}),
      bulk: ['export'],
      cardsUntil: 'xl',
      csv: { fileName: 'ospiti' },
      empty: { icon: Users, title: t('guests.emptyTitle'), description: t('guests.empty') },
      noResults: { title: t('guests.noResults') },
    });
  }, [t, panel, insights, personalDataHidden, canReadProperties, propertyRows, canFilterGroups, groupRows, language]);
}
