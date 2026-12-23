import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Archive, ArchiveRestore, Building2, CalendarDays, CircleCheck, Expand, Pause, Pencil, Power, Settings2, Trash2, Wrench } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent, ListMenuEntry, ListRowAction, ListSwipeAction } from '@/components/shared/list-view/list-types';
import { PropertyCode } from './components/property-code';
import { PropertyStatePill } from './components/property-state-pill';
import { StatusPill } from '@/components/shared/status/status-pill';
import { propertyStatus, type PropertyStatus } from '@/lib/status-dictionary';
import { formatStayDate, romeDateOf } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { ListingPropertySummary, Property } from '@/types';
import { ChannelsCell, ChannelSummary } from './components/multi-channel-status';
import './components/property-drawer';
import { propertySheetPath } from '@/features/settings-center/property-sheet/property-sheet-model';
import {
  PROPERTY_CREATE_PATH,
  PROPERTY_DRAWER_KIND,
  propertyWizardPath,
  propertyCalendarPath,
  propertyEditPath,
  propertyPath,
  propertyServiceRequestPath,
} from './properties-paths';

const needsAttention = (property: Property) => {
  const status = propertyStatus(property);
  return status === 'Pending' || status === 'Suspended';
};

export const ARCHIVED_CHIP = 'archived';

const STATUS_RANK: Record<PropertyStatus, number> = { Suspended: 0, Pending: 1, Paused: 2, Active: 3 };
const MISSING_LABELS: Record<string, string> = {
  base_data: 'baseData', cin: 'cin', documents: 'documents', safety: 'safety',
  activation_not_confirmed: 'activationNotConfirmed', photos: 'photos', calendar: 'calendar',
};

export interface PropertiesListOptions {
  canWrite: boolean;
  canReadBookings: boolean;
  busy: boolean;
  onPause: (property: Property) => void;
  onActivate: (property: Property) => void;
  onDelete: (property: Property) => void;
  channelSummaries?: ReadonlyMap<string, ListingPropertySummary> | null;
  channelsKnown?: boolean;
  /** Set while the chip «Archiviati» is chosen: no drawer then, since the list of the drawer leaves the archived ones out. */
  archived?: { onRestore: (property: Property) => void } | null;
  withArchive?: boolean;
}

export function usePropertiesList({ canWrite, canReadBookings, busy, onPause, onActivate, onDelete, channelSummaries = null, channelsKnown = true, archived = null, withArchive = false }: PropertiesListOptions) {
  const operations = useCommercialModule('operations');
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  return useMemo(() => {
    const spacesOf = (property: Property) =>
      [
        t('property.table.bedroomsCount', { count: property.bedrooms }),
        t('property.table.bathroomsCount', { count: property.bathrooms }),
        t('property.list.guestsCount', { count: property.maxGuests }),
      ].join(' · ');

    const pausedSince = (property: Property, short = false): string | null => {
      if (propertyStatus(property) !== 'Paused' || !property.pausedAt) return null;
      const paused = romeDateOf(property.pausedAt);
      const thisYear = paused.slice(0, 4) === romeDateOf(new Date().toISOString()).slice(0, 4);
      const day = formatStayDate(paused, language, { day: '2-digit', month: '2-digit', year: short && thisYear ? undefined : 'numeric' });
      return day ? t('property.list.pausedSince', { date: day }) : null;
    };

    const archivedSince = (property: Property): string | null => {
      const day = property.archivedAt ? formatStayDate(romeDateOf(property.archivedAt), language, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
      return day ? t('property.list.archived.since', { date: day }) : null;
    };

    const missingOf = (property: Property): string | null => {
      const blocking = property.missing?.filter((item) => item.blocking) ?? [];
      if (blocking.length === 0) return null;
      return t('accountProperties.list.missing', {
        items: blocking.map((item) => t(`accountProperties.missing.${MISSING_LABELS[item.code] ?? item.code}`, { defaultValue: item.code })).join(', '),
      });
    };

    const stateOf = (property: Property) =>
      property.archivedAt ? <StatusPill icon={Archive}>{t('propertySheet.archivedPill')}</StatusPill> : <PropertyStatePill status={propertyStatus(property)} />;

    /** On a phone the pill of a property to complete says what to do: the whole row leads there. */
    const phoneStateOf = (property: Property) => {
      const status = propertyStatus(property);
      return canWrite && !property.archivedAt && (status === 'Pending' || status === 'Suspended')
        ? <StatusPill tone="warning">{t('property.list.actions.complete')}</StatusPill>
        : <span className="[&_svg]:hidden">{stateOf(property)}</span>;
    };

    const placeOf = (property: Property) => {
      const street = [property.address, property.unit?.trim()].filter(Boolean).join(', ');
      return [property.city, street].filter(Boolean).join(' · ');
    };

    const priceOf = (property: Property) => (property.nightlyRate > 0 ? formatCurrency(property.nightlyRate, property.currency) : null);

    const channelsOf = (property: Property) => (
      <ChannelsCell propertyId={property.id} summary={channelSummaries?.get(property.id)} known={channelsKnown} canWrite={canWrite} onSite={!property.archivedAt && property.siteVisibility === 'Published'} />
    );

    const primaryAction = (property: Property): ListRowAction | null => {
      if (archived) {
        return canWrite
          ? { id: 'restore', label: t('property.list.archived.restore'), icon: ArchiveRestore, variant: 'outline', onSelect: () => archived.onRestore(property), disabled: busy, testId: 'property-restore' }
          : null;
      }
      const status = propertyStatus(property);
      if (status === 'Pending' || status === 'Suspended') {
        return canWrite
          ? {
              id: 'complete',
              label: t('property.list.actions.complete'),
              icon: CircleCheck,
              plainButton: true,
              href: propertyWizardPath(property.id),
              variant: 'ink',
              testId: 'property-complete',
            }
          : null;
      }
      if (status === 'Paused') {
        return canWrite
          ? {
              id: 'reactivate',
              label: t('property.list.actions.reactivate'),
              icon: Power,
              plainButton: true,
              variant: 'outline',
              onSelect: () => onActivate(property),
              disabled: busy,
              testId: 'property-reactivate',
            }
          : null;
      }
      return canReadBookings
        ? {
            id: 'calendar',
            label: t('property.list.actions.calendar'),
            icon: CalendarDays,
            plainButton: true,
            variant: 'outline',
            href: propertyCalendarPath(property.id),
            testId: 'property-calendar',
          }
        : null;
    };

    const requestService = (property: Property): ListRowAction | null =>
      operations && canReadBookings
        ? {
            id: 'request',
            label: t('property.list.actions.requestService'),
            icon: Wrench,
            href: propertyServiceRequestPath(property.id),
            testId: 'property-request-service',
          }
        : null;

    const toSwipe = (action: ListRowAction | null, tone: ListSwipeAction['tone']): ListSwipeAction | null =>
      action ? { id: action.id, label: action.label, icon: action.icon, tone, href: action.href, onSelect: action.onSelect } : null;

    return defineList<Property>({
      key: 'properties',
      menusInRow: true,
      title: t('property.page.title'),
      rowKey: (property) => property.id,
      rowLabel: (property) => property.name,
      columns: [
        {
          id: 'property',
          label: t('property.list.columns.property'),
          always: true,
          default: true,
          rowHeader: true,
          sort: (property) => property.name,
          render: (property, cell) => (
            <div className="min-w-0">
              <span className="flex min-w-0 items-center gap-1.5">
                <PropertyCode code={property.shortCode} />
                {cell.open(property.name)}
              </span>
              <span className="block break-words text-xs font-normal text-foreground/70">{placeOf(property)}</span>
            </div>
          ),
        },
        {
          id: 'status',
          label: t('property.list.columns.status'),
          default: true,
          sort: (property) => STATUS_RANK[propertyStatus(property)],
          render: (property) => {
            const since = archivedSince(property) ?? pausedSince(property);
            const missing = property.archivedAt ? null : missingOf(property);
            return (
              <div className="flex min-w-0 flex-col items-start">
                {stateOf(property)}
                {since ? <span className="text-xs font-normal text-foreground/70">{since}</span> : null}
                {missing ? <span className="text-xs font-normal text-foreground/70">{missing}</span> : null}
              </div>
            );
          },
        },
        {
          id: 'spaces',
          label: t('property.list.columns.spaces'),
          default: true,
          render: (property) => <span className="text-foreground">{spacesOf(property)}</span>,
        },
        {
          id: 'price',
          label: t('property.list.columns.price'),
          default: true,
          align: 'end',
          sort: (property) => (property.nightlyRate > 0 ? property.nightlyRate : null),
          render: (property) => {
            const price = priceOf(property);
            return price ? (
              <>
                <span className="text-foreground">{price}</span>
                <span className="block text-xs font-normal text-foreground/70">{t('property.list.perNight')}</span>
              </>
            ) : (
              <span className="text-foreground/70">{t('property.list.priceMissing')}</span>
            );
          },
        },
        ...(channelSummaries ? [{ id: 'channels', label: t('property.list.columns.channels'), default: true, render: channelsOf }] : []),
      ],
      search: {
        label: t('property.list.search'),
        placeholder: t('property.list.searchPlaceholder'),
        text: (property) => [property.name, property.city, property.address, property.postalCode, property.unit].filter(Boolean).join(' '),
      },
      chips: [
        { id: 'all', label: t('property.list.chips.all'), counted: 'always', test: (property) => !property.archivedAt },
        { id: 'active', label: t('property.list.chips.active'), counted: 'always', test: (property) => !property.archivedAt && propertyStatus(property) === 'Active' },
        { id: 'todo', label: t('property.list.chips.todo'), hint: t('property.list.chips.todoHint'), counted: 'always', test: (property) => !property.archivedAt && needsAttention(property) },
        { id: 'paused', label: t('property.list.chips.paused'), counted: 'always', test: (property) => !property.archivedAt && propertyStatus(property) === 'Paused' },
        ...(withArchive ? [{ id: ARCHIVED_CHIP, label: t('property.list.archived.show'), counted: 'always' as const, test: (property: Property) => Boolean(property.archivedAt) }] : []),
      ],
      filters: [
        {
          id: 'city',
          label: t('property.list.filters.city'),
          type: 'select',
          allLabel: t('property.list.filters.allCities'),
          options: (rows) =>
            [...new Set(rows.map((property) => property.city).filter(Boolean))]
              .sort((a, b) => a.localeCompare(b, language))
              .map((city) => ({ value: city, label: city })),
          test: (property, city) => property.city === city,
        },
      ],
      primaryAction,
      menu: (property): ListMenuEntry[] => {
        const page: ListMenuEntry = { id: 'page', label: t('property.list.actions.page'), icon: Expand, href: propertyPath(property.id), testId: 'property-page' };
        if (archived) {
          return [page, { id: 'sheet', label: t('property.list.archived.sheet'), icon: Settings2, href: propertySheetPath(property.id), testId: 'property-sheet' }];
        }
        const request = requestService(property);
        const status = propertyStatus(property);
        const entries: (ListMenuEntry | null)[] = [
          request,
          page,
          canWrite ? { id: 'edit', label: t('property.list.actions.edit'), icon: Pencil, href: propertyEditPath(property.id), testId: 'property-edit' } : null,
          canWrite && status === 'Active'
            ? { id: 'pause', label: t('property.list.actions.pause'), icon: Pause, onSelect: () => onPause(property), disabled: busy, testId: 'property-pause' }
            : null,
          canWrite ? 'separator' : null,
          canWrite
            ? { id: 'delete', label: t('property.list.actions.delete'), icon: Trash2, danger: true, onSelect: () => onDelete(property), disabled: busy, testId: 'property-delete' }
            : null,
        ];
        return entries.filter((entry): entry is ListMenuEntry => entry !== null);
      },
      swipe: (property) => archived ? { left: toSwipe(primaryAction(property), 'accent') } : ({ left: toSwipe(primaryAction(property), 'accent'), right: toSwipe(requestService(property), 'neutral') }),
      card: (property): ListCardContent => {
        const missing = missingOf(property);
        const line = archivedSince(property)
          ? [property.city, archivedSince(property)]
          : [missing ?? pausedSince(property, true) ?? [property.city, t('property.list.guestsCount', { count: property.maxGuests }), priceOf(property)].filter(Boolean).join(' · ')];
        const summary = channelSummaries?.get(property.id);
        const channelProblem = !property.archivedAt && summary && (summary.worstStatus === 'ToFix' || summary.syncAlert);
        return {
          oneLine: true,
          lead: <PropertyCode code={property.shortCode} />,
          title: property.name,
          sub: line.filter(Boolean).join(' · '),
          status: phoneStateOf(property),
          foot: channelProblem ? <ChannelSummary propertyId={property.id} worstStatus={summary.worstStatus} syncAlert={summary.syncAlert} canWrite={canWrite} /> : undefined,
        };
      },
      detail: archived ? undefined : { drawerKind: PROPERTY_DRAWER_KIND },
      rowHref: (property) => propertyPath(property.id),
      cardMenuOnly: true,
      countedAmong: (property, chip) => Boolean(property.archivedAt) === (chip === ARCHIVED_CHIP),
      cardsUntil: 'xl',
      csv: false,
      empty: {
        icon: Building2,
        title: t('property.page.emptyTitle'),
        description: t('property.page.emptyDescription'),
        action: canWrite ? { label: t('property.page.emptyCta'), href: PROPERTY_CREATE_PATH } : undefined,
      },
      noResults: {
        title: t('property.list.noResults.title'),
        description: t('property.list.noResults.description'),
        byChip: withArchive ? { [ARCHIVED_CHIP]: { title: t('property.list.archived.empty'), description: t('property.list.archived.emptyHint') } } : undefined,
      },
      countLabel: (count, chip) => t(chip === ARCHIVED_CHIP ? 'property.list.archived.count' : 'property.list.count', { count }),
    });
  }, [t, language, operations, canWrite, canReadBookings, busy, onPause, onActivate, onDelete, channelSummaries, channelsKnown, archived, withArchive]);
}
