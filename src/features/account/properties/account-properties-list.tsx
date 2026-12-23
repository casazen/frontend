import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, BookOpen, Building2, CircleCheck, Expand, Settings2, Trash2, UserCheck, Users } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent, ListEmpty, ListMenuEntry, ListRowAction, ListSwipeAction } from '@/components/shared/list-view/list-types';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { statusLabel } from '@/components/shared/status/status-view';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { propertyModePath, propertyDetailPath } from '@/features/properties/mode/paths';
import { propertyActivationPath } from '@/features/properties/properties-paths';
import { formatPropertyLocation } from '@/features/properties/property-location';
import type { LongRentPropertyStatus, PropertyStatus } from '@/lib/status-dictionary';
import { areaKeyOf, missingText, type AccountPropertyRights, type AccountPropertyRow, type AccountPropertyState } from './account-properties-model';
import { CompletenessCell, ModeTag, PeopleButton, PropertyCode, ScheduledChange, StateCell, Unknown } from './account-property-cells';
import { ACCOUNT_PROPERTY_DRAWER_KIND } from './account-property-drawer';

export interface AccountPropertiesListOptions {
  rights: AccountPropertyRights;
  membersKnown: boolean;
  peopleKnown: boolean;
  onAssignOne: (row: AccountPropertyRow) => void;
  onAssignMany: (rows: AccountPropertyRow[]) => Promise<void>;
  onRestore: (rows: AccountPropertyRow[]) => Promise<void>;
  onDelete: (row: AccountPropertyRow) => void;
  onWho: (row: AccountPropertyRow) => void;
  onAdd: (() => void) | undefined;
  configure?: AccountPropertyConfigure | null;
}

export interface AccountPropertyConfigure {
  sheet: (propertyId: string) => string;
  houseGuide: ((propertyId: string) => string) | null;
}

const STATE_RANK: Record<AccountPropertyState['kind'], Record<string, number>> = {
  property: { Suspended: 0, Pending: 1, Paused: 2, Active: 3 } satisfies Record<PropertyStatus, number>,
  longRentProperty: { Free: 4, Rented: 5 } satisfies Record<LongRentPropertyStatus, number>,
};

const rankOf = (state: AccountPropertyState | null) => (state ? (STATE_RANK[state.kind][state.status] ?? 9) : null);

const stateKey = (state: AccountPropertyState) => `${state.kind}:${state.status}`;

const NOBODY_FILTER = '-';

/**
 * The list of the properties of the account, in the words of the owner: the unified list (UI-14) with one row for each property
 * of every section, how it is let, its state, who is in charge and how many people can open it. The name opens its drawer; the
 * pages of a property are the ones of its section. All the rows are in the page (`GET /properties`), so the list searches,
 * filters and sorts them itself.
 *
 * The design also has what the long-term properties lack (APE, cadastral data, rent) and "passes to long-term from 15 November"
 * on the row. The property records do not carry them (a document, a field that is not in the model, a change that is read one
 * property at a time), so they are not here and not made up: the scheduled change is in the drawer.
 */
export function useAccountPropertiesList({
  rights,
  membersKnown,
  peopleKnown,
  onAssignOne,
  onAssignMany,
  onRestore,
  onDelete,
  onWho,
  onAdd,
  configure = null,
}: AccountPropertiesListOptions) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { shortRead, shortWrite, longRead, longWrite } = rights;

  return useMemo(() => {
    const canRead = (row: AccountPropertyRow) => (row.mode === 'Long' ? longRead : shortRead);
    const canWrite = (row: AccountPropertyRow) => (row.mode === 'Long' ? longWrite : shortWrite);

    const primaryAction = (row: AccountPropertyRow): ListRowAction | null =>
      row.needsCompleting && shortWrite
        ? { id: 'complete', label: t('accountProperties.list.actions.complete'), icon: CircleCheck, href: propertyActivationPath(row.property.id), variant: 'outline', testId: 'account-property-complete' }
        : configure && row.mode === 'Short'
          ? { id: 'configure', label: t('accountProperties.list.actions.configure'), icon: Settings2, href: configure.sheet(row.property.id), variant: 'outline', testId: 'account-property-configure' }
        : canRead(row)
          ? { id: 'page', label: t('accountProperties.list.actions.page'), icon: Expand, href: propertyDetailPath(areaKeyOf(row.mode), row.property.id) }
          : null;

    const toSwipe = (action: ListRowAction | null, tone: ListSwipeAction['tone']): ListSwipeAction | null =>
      action ? { id: action.id, label: action.label, icon: action.icon, tone, href: action.href, onSelect: action.onSelect } : null;

    const personInCharge = (row: AccountPropertyRow) => (row.responsible ? row.responsible.name : t('accountProperties.list.nobody'));

    const empty: ListEmpty = {
      icon: Building2,
      title: t('accountProperties.list.emptyTitle'),
      description: t('accountProperties.list.emptyDescription'),
      action: onAdd ? { label: t('accountProperties.add.button'), onClick: onAdd } : undefined,
    };

    return defineList<AccountPropertyRow>({
      key: 'account-properties',
      wideDefaultColumns: true,
      title: t('accountProperties.list.title'),
      rowKey: (row) => row.property.id,
      rowLabel: (row) => row.property.name,
      columns: [
        {
          id: 'property',
          label: t('accountProperties.list.columns.property'),
          always: true,
          default: true,
          rowHeader: true,
          sort: (row) => row.property.name,
          render: (row, cell) => (
            <div className="flex min-w-0 items-center gap-3">
              <PropertyThumb hideFallback photoUrls={row.property.photoUrls} />
              <div className="min-w-0">
                <span className="flex min-w-0 items-baseline gap-1.5">
                  {row.property.shortCode && <PropertyCode code={row.property.shortCode} />}
                  {cell.open(row.property.name)}
                </span>
                <span className="block break-words text-xs font-normal text-muted-foreground">{row.property.city?.trim() || formatPropertyLocation(row.property)}</span>
                {!canRead(row) && <span className="block text-xs font-normal text-muted-foreground">{t('teamView.denied')}</span>}
              </div>
            </div>
          ),
        },
        {
          id: 'mode',
          label: t('accountProperties.list.columns.mode'),
          default: true,
          sort: (row) => row.mode,
          render: (row) => <ModeTag row={row} />,
        },
        {
          id: 'state',
          label: t('accountProperties.list.columns.state'),
          default: true,
          sort: (row) => rankOf(row.state),
          render: (row) => <StateCell row={row} />,
        },
        {
          id: 'completeness',
          label: t('accountProperties.list.columns.completeness'),
          default: true,
          sort: (row) => row.completeness,
          render: (row) => <CompletenessCell row={row} />,
        },
        {
          id: 'responsible',
          label: t('accountProperties.list.columns.responsible'),
          default: true,
          sort: (row) => row.responsible?.name ?? null,
          render: (row) =>
            membersKnown ? (
              row.responsible || !canWrite(row) ? (
                <span className="break-words">{personInCharge(row)}</span>
              ) : (
                <button
                  type="button"
                  className="inline-flex min-h-8 items-center rounded-sm font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t('accountProperties.list.assignLabel', { name: row.property.name })}
                  onClick={() => onAssignOne(row)}
                >
                  {t('accountProperties.list.assign')}
                </button>
              )
            ) : (
              <Unknown />
            ),
        },
        {
          id: 'people',
          label: t('accountProperties.list.columns.people'),
          default: true,
          sort: (row) => row.people,
          render: (row) => <PeopleButton row={row} onWho={onWho} />,
        },
      ],
      search: {
        label: t('accountProperties.list.search'),
        placeholder: t('accountProperties.list.searchPlaceholder'),
        text: (row) => [row.property.name, row.property.city, row.property.address, row.property.postalCode, row.property.unit, row.responsible?.name].filter(Boolean).join(' '),
      },
      chips: [
        { id: 'all', counted: 'always', label: t('accountProperties.list.chips.all'), test: () => true },
        { id: 'short', counted: 'always', label: t('accountProperties.list.chips.short'), test: (row) => row.mode === 'Short' },
        { id: 'long', counted: 'always', label: t('accountProperties.list.chips.long'), test: (row) => row.mode === 'Long' },
        { id: 'todo', counted: 'always', label: t('accountProperties.list.chips.todo'), hint: t('accountProperties.list.chips.todoHint'), urgent: true, test: (row) => row.needsCompleting },
      ],
      filters: [
        ...(membersKnown
          ? [
              {
                id: 'responsible',
                type: 'select' as const,
                label: t('accountProperties.list.filters.responsible'),
                allLabel: t('accountProperties.list.filters.allResponsibles'),
                options: (rows: readonly AccountPropertyRow[]) => [
                  ...[...new Map(rows.flatMap((row) => (row.responsible ? [[row.responsible.userId, row.responsible.name] as const] : []))).entries()]
                    .sort(([, a], [, b]) => a.localeCompare(b, language))
                    .map(([userId, name]) => ({ value: userId, label: name })),
                  ...(rows.some((row) => !row.responsible) ? [{ value: NOBODY_FILTER, label: t('accountProperties.list.nobody') }] : []),
                ],
                test: (row: AccountPropertyRow, value: string) => (value === NOBODY_FILTER ? !row.responsible : row.responsible?.userId === value),
              },
            ]
          : []),
        {
          id: 'state',
          type: 'select' as const,
          label: t('accountProperties.list.filters.state'),
          allLabel: t('accountProperties.list.filters.allStates'),
          options: (rows: readonly AccountPropertyRow[]) => {
            const states = new Map<string, AccountPropertyState>();
            for (const row of rows) if (row.state) states.set(stateKey(row.state), row.state);
            return [...states.values()]
              .sort((a, b) => (rankOf(a) ?? 9) - (rankOf(b) ?? 9))
              .map((state) => ({ value: stateKey(state), label: statusLabel(state.kind, state.status, 'host', t, i18n) }));
          },
          test: (row: AccountPropertyRow, value: string) => (row.state ? stateKey(row.state) === value : false),
        },
      ],
      defaultSort: 'property:asc',
      primaryAction,
      menu: (row): ListMenuEntry[] => {
        const area = areaKeyOf(row.mode);
        const entries: (ListMenuEntry | null)[] = [
          canRead(row) && primaryAction(row)?.id !== 'page'
            ? { id: 'page', label: t('accountProperties.list.actions.page'), icon: Expand, href: propertyDetailPath(area, row.property.id), testId: 'account-property-page' }
            : null,
          { id: 'who', label: t('accountProperties.list.actions.who'), icon: Users, onSelect: () => onWho(row), testId: 'account-property-who' },
          configure && row.mode === 'Short' && primaryAction(row)?.id !== 'configure'
            ? { id: 'configure', label: t('accountProperties.list.actions.configure'), icon: Settings2, href: configure.sheet(row.property.id), testId: 'account-property-configure' }
            : null,
          configure?.houseGuide && row.mode === 'Short'
            ? { id: 'house-guide', label: t('accountProperties.list.actions.houseGuide'), icon: BookOpen, href: configure.houseGuide(row.property.id), testId: 'account-property-house-guide' }
            : null,
          canWrite(row) && row.mode === 'Long'
            ? {
                id: 'mode',
                label: t('accountProperties.list.actions.toShort'),
                icon: ArrowRightLeft,
                href: propertyModePath(area, row.property.id, 'account'),
                testId: 'account-property-mode',
              }
            : null,
          membersKnown && canWrite(row)
            ? { id: 'assign', label: t('accountProperties.list.actions.assign'), icon: UserCheck, onSelect: () => onAssignOne(row), testId: 'account-property-assign' }
            : null,
          shortWrite && canWrite(row) ? 'separator' : null,
          shortWrite && canWrite(row)
            ? { id: 'delete', label: t('accountProperties.list.actions.delete'), icon: Trash2, danger: true, onSelect: () => onDelete(row), testId: 'account-property-delete' }
            : null,
        ];
        return entries.filter((entry): entry is ListMenuEntry => entry !== null);
      },
      bulk:
        membersKnown && (shortWrite || longWrite)
          ? [
              {
                id: 'assign',
                label: t('accountProperties.list.bulk.assign'),
                icon: UserCheck,
                run: (rows) => onAssignMany(rows.filter(canWrite)),
                undo: (rows) => onRestore(rows.filter(canWrite)),
                doneMessage: (count) => t('accountProperties.responsible.done', { count }),
              },
            ]
          : undefined,
      swipe: (row) => ({ left: toSwipe(primaryAction(row), 'accent') }),
      card: (row): ListCardContent => ({
        hideLeadOnPhone: true,
        lead: <PropertyThumb hideFallback photoUrls={row.property.photoUrls} className="size-14" />,
        title: row.property.name,
        sub: `${t(row.mode === 'Long' ? 'accountProperties.mode.long' : 'accountProperties.mode.short')} · ${formatPropertyLocation(row.property)}`,
        status:
          row.state?.kind === 'property' ? (
            <StatusBadge kind="property" status={row.state.status} />
          ) : row.state?.kind === 'longRentProperty' ? (
            <StatusBadge kind="longRentProperty" status={row.state.status} />
          ) : undefined,
        meta: [
          ...(membersKnown ? [{ icon: UserCheck, text: personInCharge(row), label: t('accountProperties.list.columns.responsible') }] : []),
          ...(peopleKnown && row.people !== null ? [{ icon: Users, text: t('accountProperties.list.people', { count: row.people }), label: t('accountProperties.list.columns.people') }] : []),
        ],
        foot:
          !canRead(row) || row.missing.length > 0 || row.property.scheduledModeChange ? (
            <div className="space-y-0.5">
              {!canRead(row) && <p className="text-sm">{t('teamView.denied')}</p>}
              {row.missing.length > 0 ? <p className="text-sm text-foreground/70">{missingText(row.missing, t)}</p> : null}
              <ScheduledChange row={row} className="block break-words text-sm text-foreground/70" />
            </div>
          ) : undefined,
      }),
      detail: { drawerKind: ACCOUNT_PROPERTY_DRAWER_KIND },
      rowHref: (row) => (canRead(row) ? propertyDetailPath(areaKeyOf(row.mode), row.property.id) : undefined),
      cardsUntil: 'xl',
      csv: false,
      empty,
      noResults: { title: t('accountProperties.list.noResults.title'), description: t('accountProperties.list.noResults.description') },
      countLabel: (count) => t('accountProperties.list.count', { count }),
    });
  }, [t, i18n, language, shortRead, shortWrite, longRead, longWrite, membersKnown, peopleKnown, onAssignOne, onAssignMany, onRestore, onDelete, onWho, onAdd, configure]);
}
