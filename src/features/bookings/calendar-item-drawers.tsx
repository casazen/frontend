import { useContext, useMemo, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { todayInRome } from '@/lib/stay-dates';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useHostCalendar } from '@/queries/use-host-calendar';
import type {
  HostCalendarBlockItem,
  HostCalendarIcalItem,
  HostCalendarItem,
  HostCalendarProperty,
} from '@/types/host-calendar.types';
import { BlockDetailsBody } from './components/block-details';
import { blockSourceLabel, toHostCalendarBlockEvent } from './lib/host-calendar';
import { PLANNER_ZOOM, parseCalendarView, parseTimelineZoom, plannerQuery, resolveCalendarAnchor } from './lib/host-timeline';

const BOOKINGS_PATH = '/app/short-rent/bookings';
const LINK = 'h-auto min-h-11 whitespace-normal py-2';

function useCalendarItem(id: string) {
  const { flags } = useFeatureFlags();
  const [searchParams] = useSearchParams();
  const view = flags.plannerCompact ? parseCalendarView(searchParams.get('view'), true) : 'timeline';
  const query = plannerQuery(
    view,
    resolveCalendarAnchor(searchParams.get('from'), view, todayInRome()),
    parseTimelineZoom(searchParams.get('zoom'), flags.plannerCompact ? PLANNER_ZOOM : undefined),
    searchParams.get('propertyId') ?? '',
  );
  const calendar = useHostCalendar(query, { refetchOnMount: false });
  const item = calendar.data?.items.find((candidate) => candidate.id === id);
  const property = item ? calendar.data?.properties.find((candidate) => candidate.id === item.propertyId) : undefined;
  return { calendar, item, property };
}

interface ItemDrawerProps<T extends HostCalendarItem> {
  id: string;
  matches: (item: HostCalendarItem) => item is T;
  children: (item: T, property: HostCalendarProperty | undefined) => ReactNode;
}

function ItemDrawer<T extends HostCalendarItem>({ id, matches, children }: ItemDrawerProps<T>) {
  const { t } = useTranslation();
  const { calendar, item, property } = useCalendarItem(id);

  if (calendar.isLoading) return <SkeletonLine lines={5} />;
  if (calendar.isError && !calendar.data) {
    return <ErrorState title={t('detailDrawer.calendar.loadError')} error={calendar.error} onRetry={() => void calendar.refetch()} />;
  }
  if (!item || !matches(item)) {
    return (
      <div className="space-y-3 text-sm" data-testid="calendar-item-missing">
        <p>{t('detailDrawer.calendar.missing')}</p>
        <Button asChild variant="outline" className={LINK}>
          <Link to={`${BOOKINGS_PATH}/calendar?view=timeline`}>{t('detailDrawer.calendar.openCalendar')}</Link>
        </Button>
      </div>
    );
  }
  return <>{children(item, property)}</>;
}

const isBlockItem = (item: HostCalendarItem): item is HostCalendarIcalItem | HostCalendarBlockItem => item.type === 'Ical' || item.type === 'Block';
const isIcalItem = (item: HostCalendarItem): item is HostCalendarIcalItem => item.type === 'Ical';

function BlockContent({ item, property, close }: { item: HostCalendarIcalItem | HostCalendarBlockItem; property?: HostCalendarProperty; close: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const workspace = useContext(WorkspaceContext);
  const block = useMemo(() => toHostCalendarBlockEvent(item), [item]);

  return (
    <div className="space-y-4 pb-2" data-testid={item.type === 'Ical' ? 'ical-drawer' : 'block-drawer'}>
      {property ? <p className="break-words text-sm text-foreground/70">{property.name}</p> : null}
      <div className="space-y-3 text-sm">
        <BlockDetailsBody
          block={block}
          propertyId={item.propertyId}
          canWrite={workspace?.hasPermission('short-rent', 'booking.write') ?? false}
          canWriteProperty={workspace?.hasPermission('short-rent', 'property.write') ?? false}
          onStayCreated={(booking) => navigate(`${BOOKINGS_PATH}/${booking.id}?tab=guest`)}
          onBlockDeleted={close}
        />
      </div>
      {item.type === 'Ical' ? (
        <Button asChild variant="outline" className={LINK}>
          <Link to={propertyTabPath(item.propertyId, 'ical')}>{t('detailDrawer.ical.channels')}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function IcalDrawerContent({ id, close }: DetailContentProps) {
  return (
    <ItemDrawer id={id} matches={isIcalItem}>
      {(item, property) => <BlockContent item={item} property={property} close={close} />}
    </ItemDrawer>
  );
}

export function BlockDrawerContent({ id, close }: DetailContentProps) {
  return (
    <ItemDrawer id={id} matches={(item): item is HostCalendarBlockItem => item.type === 'Block'}>
      {(item, property) => <BlockContent item={item} property={property} close={close} />}
    </ItemDrawer>
  );
}

export function BlockDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { item } = useCalendarItem(id);
  if (!item || !isBlockItem(item)) return null;
  const block = toHostCalendarBlockEvent(item);
  const source = blockSourceLabel(block, t);
  return (
    <>
      {block.manual ? t('booking.calendar.manualBlock.title', { reason: source }) : t('booking.calendar.block.title', { source })}
      <BrandLogo brand={block.channel} variant="chip" className="ml-2 align-middle" />
    </>
  );
}
