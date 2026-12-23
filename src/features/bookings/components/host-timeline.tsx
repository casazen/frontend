import { useMemo, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Briefcase, Calendar, CalendarX2, ChevronDown, ChevronLeft, ChevronRight, Home, Lock, Sparkles, User, Wrench, X } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { propertyPath } from '@/features/properties/properties-paths';
import { brandLogoFor } from '@/lib/brand-logos';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import type { CalendarDayInfo } from '@/types/calendar-days.types';
import type { HostCalendarItem } from '@/types/host-calendar.types';
import { calendarKindInfo } from '../lib/calendar-kinds';
import { useUnreadMessagesOf } from '../lib/unread-messages-context';
import { UnreadMessagesBadge } from '@/components/shared/unread-messages-badge';
import { dayLabel, showsPrice, type DayLayer } from '../lib/day-layer';
import { isDaySelected, type DaySelection } from '../lib/day-selection';
import {
  channelLabel,
  isWeekendDay,
  itemRangeText,
  serviceItemTitle,
  serviceTimeText,
  stayItemTitle,
  type TimelineBar,
  type TimelineChip,
  type TimelineRow,
} from '../lib/host-timeline';
import { CHANNEL_ICONS, channelOf } from '../lib/ota-stay';
import { siteLogoOf, useAgencyLogo } from '../lib/site-logo';
import { PlannerActivityMarkers, TimelineActivityRow } from './calendar-activities';
import { ChannelLogo } from './channel-logo';
import { DayCellContent } from './day-cell-content';
import './host-calendar.css';
import './host-timeline.css';
import '../planner/planner.css';
import { channelCode, halfDayPlacement, matchesQuick, plannerBarTitle, plannerNameOf, plannerSections, type PlannerView } from '../planner/planner-model';
import { PAYMENT_ICONS } from '../planner/planner-legend';

const percent = (days: number, total: number) => Math.round((days / total) * 100_000) / 1000;

const SERVICE_ICONS = { Cleaning: Sparkles, Maintenance: Wrench, Other: Briefcase } as const;

type OpenItem = (item: HostCalendarItem, opener: HTMLElement) => void;

interface BarProps {
  bar: TimelineBar;
  propertyName: string;
  days: number;
  focused: boolean;
  onOpen: OpenItem;
  planner?: PlannerView;
  dragging?: boolean;
  onDragChange?: (drag: Drag | null) => void;
}

interface Drag {
  itemId: string;
  propertyId: string;
}

function StayBar({ bar, propertyName, days, focused, onOpen, planner, dragging = false, onDragChange }: BarProps) {
  const { t, i18n } = useTranslation();
  const { item, span, lane, kind, conflict } = bar;
  const info = calendarKindInfo(kind);
  // The planner tells the owner's stay apart from a manual block with the house, as in its legend.
  const ownerStay = planner !== undefined && item.type === 'Block' && item.reason === 'Owner';
  const Icon = conflict ? (planner ? X : CalendarX2) : ownerStay ? Home : planner && kind === 'Confirmed' ? Calendar : info.icon;
  const title = stayItemTitle(item, t);
  const barTitle = planner ? plannerBarTitle(item, title, t) : title;
  const code = planner && item.type === 'Booking' ? channelCode(item.channel) : '';
  const unread = useUnreadMessagesOf(item.type === 'Booking' ? item.id : null);
  const channel = item.type === 'Booking' ? channelLabel(item.channel, t) : '';
  const ChannelIcon = item.type === 'Booking' && item.channel ? CHANNEL_ICONS[channelOf(item.channel)] : null;
  const portal = item.type === 'Booking' || item.type === 'Ical' ? item.channel : undefined;
  const origin = item.type === 'Booking' ? item.origin : undefined;
  const agencyLogo = useAgencyLogo();
  const hasLogo = brandLogoFor(portal) !== null || siteLogoOf(origin, agencyLogo) !== null;
  const titleIsPortal = item.type === 'Ical' && hasLogo && !item.feedLabel?.trim();
  const booking = item.type === 'Booking' ? item : null;
  const payment = planner && booking?.paymentState ? booking.paymentState : null;
  const PaymentIcon = payment ? PAYMENT_ICONS[payment] : null;
  const blocked = planner !== undefined && booking?.arrivalBlocked === true;
  const lock = <span className="planner-bar__lock" data-testid="planner-bar-lock" role="img" aria-label={t('stayJourney.strip.blocked')}><Lock aria-hidden="true" /></span>;
  const label = [
    barTitle, propertyName, itemRangeText(item, t, i18n.language), t(info.labelKey), channel,
    planner && booking?.numberOfGuests ? t('planner.bar.guests', { count: booking.numberOfGuests }) : '',
    payment ? t(`planner.payment.${payment}`) : '',
    blocked ? [t('stayJourney.strip.blocked'), booking?.arrivalBlockedText].filter(Boolean).join(': ') : '',
    conflict ? t('booking.calendar.timeline.conflict') : '', unread > 0 ? t('booking.messages.unread', { count: unread }) : '',
  ]
    .filter(Boolean)
    .join(', ');
  const place = planner ? halfDayPlacement(span, days) : { left: span.index, width: span.length };
  const dimmed = planner ? !matchesQuick(item, planner.quick, planner.today) : false;
  const style = { left: `${percent(place.left, days)}%`, width: `${percent(place.width, days)}%`, '--lane': lane } as CSSProperties;

  const draggable = planner?.move?.canDrag(item) === true;
  const dragProps = draggable ? {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLButtonElement>) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.id);
      onDragChange?.({ itemId: item.id, propertyId: item.propertyId });
    },
    onDragEnd: () => onDragChange?.(null),
  } : {};

  if (planner) {
    return (
      <li style={style} data-dimmed={dimmed || undefined}>
        <button
          type="button"
          {...dragProps}
          data-draggable={draggable || undefined}
          data-drag-origin={dragging || undefined}
          className={cn('host-timeline-item planner-bar', `host-calendar-event--${conflict ? 'conflict' : kind}`)}
          data-testid="timeline-bar"
          data-kind={kind}
          data-item-id={item.id}
          data-conflict={conflict || undefined}
          data-focus={focused || undefined}
          data-guide={focused ? 'overlap' : undefined}
          data-blocked={blocked || undefined}
          data-owner={ownerStay || undefined}
          data-clipped-start={span.clippedStart || undefined}
          data-clipped-end={span.clippedEnd || undefined}
          aria-label={label}
          title={label}
          onClick={(event) => onOpen(item, event.currentTarget)}
        >
          {span.clippedStart ? <ChevronLeft aria-hidden="true" /> : null}
          {planner.phone ? null : <Icon data-testid="planner-bar-kind" aria-hidden="true" />}
          {code ? <span className="planner-channel" aria-hidden="true">{code}</span> : null}
          {booking?.numberOfGuests && !planner.phone ? <span className="planner-bar__guests"><User aria-hidden="true" />{booking.numberOfGuests}</span> : null}
          {PaymentIcon && !planner.phone ? <PaymentIcon className="planner-mark" data-mark={payment} aria-hidden="true" /> : null}
          {blocked && !planner.phone ? lock : null}
          <span className="planner-bar__name">{barTitle}</span>
          {planner.phone && (ownerStay || conflict || kind === 'toReview') ? <Icon aria-hidden="true" /> : null}
          {blocked && planner.phone ? lock : null}
          {unread > 0 && !planner.phone ? <span className="planner-bar__unread" data-testid="unread-messages-badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span> : null}
          {span.clippedEnd ? <ChevronRight aria-hidden="true" /> : null}
        </button>
      </li>
    );
  }

  return (
    <li style={style}>
      <button
        type="button"
        className={cn('host-timeline-item', `host-calendar-event--${kind}`)}
        data-testid="timeline-bar"
        data-kind={kind}
        data-item-id={item.id}
        data-conflict={conflict || undefined}
        data-focus={focused || undefined}
        data-guide={focused ? 'overlap' : undefined}
        data-clipped-start={span.clippedStart || undefined}
        data-clipped-end={span.clippedEnd || undefined}
        aria-label={label}
        title={label}
        onClick={(event) => onOpen(item, event.currentTarget)}
      >
        <Icon className={cn('host-timeline-item__icon', conflict && 'host-timeline-item__flag')} aria-hidden="true" />
        <span className="host-timeline-item__title" data-portal-name={titleIsPortal || undefined}>
          {title}
        </span>
        <UnreadMessagesBadge count={unread} />
        {channel ? (
          <span className={cn('host-timeline-item__sub', hasLogo && 'host-timeline-item__sub--logo')}>
            <ChannelLogo
              brand={portal}
              origin={origin}
              variant="chip"
              className="h-5 w-12"
              fallback={
                <>
                  {ChannelIcon ? <ChannelIcon aria-hidden="true" /> : null}
                  {channel}
                </>
              }
            />
          </span>
        ) : item.type === 'Ical' && hasLogo ? (
          <span className="host-timeline-item__logo">
            <BrandLogo brand={portal} variant="chip" className="h-5 w-12" fallback={titleIsPortal ? <span className="host-timeline-item__title">{title}</span> : null} />
          </span>
        ) : null}
      </button>
    </li>
  );
}

interface ChipProps {
  chip: TimelineChip;
  propertyName: string;
  days: number;
  focused: boolean;
  onOpen: OpenItem;
}

function ServiceChip({ chip, propertyName, days, focused, onOpen }: ChipProps) {
  const { t, i18n } = useTranslation();
  const { item, index, slot } = chip;
  const Icon = SERVICE_ICONS[item.serviceKind ?? 'Other'];
  const title = serviceItemTitle(item, t);
  const when = serviceTimeText(item, i18n.language) || formatStayDate(item.from, i18n.language, { day: 'numeric', month: 'long' });
  const label = [title, propertyName, item.supplierName, getServiceRequestStatusLabel(item.serviceStatus ?? '', t), when].filter(Boolean).join(', ');
  const style = { left: `${percent(index, days)}%`, width: `${percent(1, days)}%`, '--slot': slot } as CSSProperties;

  return (
    <li style={style}>
      <button
        type="button"
        className="host-timeline-item host-timeline-chip host-calendar-event--service"
        data-testid="timeline-chip"
        data-item-id={item.id}
        data-status={item.serviceStatus}
        data-focus={focused || undefined}
        aria-label={label}
        title={label}
        onClick={(event) => onOpen(item, event.currentTarget)}
      >
        <Icon className="host-timeline-item__icon" aria-hidden="true" />
        <span className="host-timeline-item__title">{title}</span>
      </button>
    </li>
  );
}

function PlannerDayHead({ day, today, phone = false }: { day: string; today: boolean; phone?: boolean }) {
  const { t, i18n } = useTranslation();
  const weekday = formatStayDate(day, i18n.language, { weekday: 'short' });
  const date = Number(day.slice(8, 10));
  const inOneLine = today && !phone;
  return (
    <div className={cn('planner-day', today && 'is-today', isWeekendDay(day) && 'is-weekend')}>
      <span>{inOneLine ? `${weekday} ${date}` : weekday}</span>
      {inOneLine ? null : <b>{date}</b>}
      {today ? <span className="planner-day__today">{t('booking.calendar.toolbar.today')}</span> : null}
    </div>
  );
}

function PhoneDayCell({ info }: { info: CalendarDayInfo }) {
  const { t } = useTranslation();
  return (
    <span className="planner-phone-cell" data-testid="day-cell">
      <span>{Math.round(info.priceCents / 100)}</span>
      {info.minNights >= 2 ? <span>{t('planner.minNightsShort', { count: info.minNights })}</span> : null}
    </span>
  );
}

interface HostTimelineProps {
  planner?: PlannerView;
  rows: readonly TimelineRow[];
  photosByProperty?: ReadonlyMap<string, readonly string[]>;
  days: readonly string[];
  today: string;
  focusId: string;
  busy: boolean;
  onOpen: OpenItem;
  dayLayer?: DayLayer;
  selection?: DaySelection | null;
  onPressDay?: (propertyId: string, day: string, shift: boolean, origin?: string) => void;
  onClearSelection?: () => void;
  /** The property whose row is lit, as the Cruscotto does for the work chosen above its week. */
  highlightPropertyId?: string;
}

/**
 * The Timeline of the host calendar (SR-02): every property is a row with its name on the left, every day a column; the stays and
 * the blocks are bars over their nights (on two lanes when they overlap) and the interventions marks under them. It is only to
 * read: a click or Enter on an entry opens its drawer. The strip scrolls sideways inside its own box, the names stay in place.
 * Its structure is a list of buttons per property, in the order of the days, so that Tab and a screen reader go through it
 * property by property.
 */
export function HostTimeline({ planner, rows, photosByProperty, days, today, focusId, busy, onOpen, dayLayer, selection = null, onPressDay, onClearSelection, highlightPropertyId }: HostTimelineProps) {
  const { t, i18n } = useTranslation();
  const style = { '--n': days.length } as CSSProperties;
  const selectable = onPressDay !== undefined;
  const labels = useMemo(() => {
    const names = new Map<string, string>();
    for (const { property } of rows) {
      const layer = dayLayer?.get(property.id);
      if (!selectable && !layer) continue;
      for (const day of days) {
        names.set(`${property.id}|${day}`, dayLabel({ date: day, propertyName: property.name, today, language: i18n.language, currency: layer?.currency, info: layer?.days.get(day) }, t));
      }
    }
    return names;
  }, [rows, days, dayLayer, today, i18n.language, t, selectable]);
  const [active, setActive] = useState<{ propertyId: string; day: string } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropRow, setDropRow] = useState<string | null>(null);
  const move = planner?.move;
  const changeDrag = (next: Drag | null) => {
    setDrag(next);
    if (!next) setDropRow(null);
  };
  const dropHandlers = (propertyId: string) => (move && drag && drag.propertyId !== propertyId ? {
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (dropRow !== propertyId) setDropRow(propertyId);
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropRow((row) => (row === propertyId ? null : row));
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const item = rows.flatMap((row) => row.bars).find((bar) => bar.item.id === drag.itemId)?.item;
      changeDrag(null);
      if (item) move.onDrop(item, propertyId);
    },
  } : {});
  const firstRow = rows[0]?.property.id;
  const stillThere = active !== null && rows.some((row) => row.property.id === active.propertyId) && days.includes(active.day);
  const tabbable = stillThere ? active : firstRow ? { propertyId: firstRow, day: days.includes(today) ? today : (days[0] ?? '') } : null;

  const focusDay = (root: HTMLElement, propertyId: string, day: string) => {
    const key = `${propertyId}|${day}`;
    Array.from(root.querySelectorAll<HTMLElement>('[data-cell]'))
      .find((cell) => cell.dataset.cell === key)
      ?.focus();
  };

  const handleCellKeyDown = (event: KeyboardEvent<HTMLElement>, propertyId: string, day: string) => {
    if (!onPressDay) return;
    const root = event.currentTarget.closest<HTMLElement>('[data-testid="host-timeline"]');
    if (!root) return;
    const index = days.indexOf(day);
    const rowIndex = rows.findIndex((row) => row.property.id === propertyId);
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        event.preventDefault();
        const target = days[index + (event.key === 'ArrowLeft' ? -1 : 1)];
        if (!target) return;
        if (event.shiftKey) onPressDay(propertyId, target, true, day);
        focusDay(root, propertyId, target);
        return;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        event.preventDefault();
        const other = rows[rowIndex + (event.key === 'ArrowUp' ? -1 : 1)];
        if (other) focusDay(root, other.property.id, day);
        return;
      }
      case 'Home':
      case 'End': {
        event.preventDefault();
        const target = event.key === 'Home' ? days[0] : days[days.length - 1];
        if (target) focusDay(root, propertyId, target);
        return;
      }
      case 'Enter':
      case ' ':
        event.preventDefault();
        onPressDay(propertyId, day, event.shiftKey);
        return;
      case 'Escape':
        if (selection) {
          event.preventDefault();
          onClearSelection?.();
        }
        return;
      default:
    }
  };

  return (
    <div className="host-timeline" style={style} data-single={rows.length === 1 || undefined} data-zoom={days.length} data-density={planner?.density} data-phone={planner?.phone || undefined} data-planner={planner ? '' : undefined} data-testid="host-timeline" aria-busy={busy}>
      <div className="host-timeline__scroll" role="region" aria-label={t('booking.calendar.timeline.label')}>
        <div className="host-timeline__grid">
          <div className="host-timeline__head" aria-hidden="true">
            <div className="host-timeline__corner">{planner ? t('planner.unitsColumn', { count: rows.length }) : t('booking.calendar.timeline.corner')}</div>
            <div className="host-timeline__days">
              {days.map((day, index) => (
                planner ? <PlannerDayHead key={day} day={day} today={day === today} phone={planner.phone} /> :
                <div key={day} className={cn('host-timeline__day', day === today && 'is-today')}>
                  {index === 0 || day.endsWith('-01') ? (
                    <span className="host-timeline__month">{formatStayDate(day, i18n.language, { month: 'short' })}</span>
                  ) : null}
                  <span>{formatStayDate(day, i18n.language, { weekday: 'short' })}</span>
                  <b>{Number(day.slice(8, 10))}</b>
                </div>
              ))}
            </div>
          </div>

          {(planner ? plannerSections(rows, planner.groups, i18n.language) : [{ group: null, rows: [...rows], currencies: [], place: '' }]).map((section) => {
            const group = section.group;
            const collapsed = group !== null && planner !== undefined && planner.collapsed.has(group.id);
            return [
              planner && group ? (
                <div key={`group-${group.id}`} className="planner-group" data-testid="planner-group">
                  <button
                    type="button"
                    className="planner-group__toggle"
                    aria-expanded={!collapsed}
                    onClick={() => planner.onToggleGroup(group.id)}
                    data-testid={`planner-group-${group.id}`}
                  >
                    <ChevronDown aria-hidden="true" className="planner-group__chevron" />
                    <span aria-hidden="true" className="planner-group__dot" style={{ background: group.color }} />
                    <span className="planner-group__name">{group.name}</span>
                    <span className="planner-group__meta">
                      {[t('planner.group.units', { count: section.rows.length }), section.currencies.join(' · '), section.place].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </div>
              ) : null,
              ...(collapsed ? [] : section.rows.map(({ property, bars, lanes, chips, slots }) => {
            const paused = property.status === 'Paused';
            const rowStyle = { '--lanes': lanes, '--slots': slots } as CSSProperties;
            const rowLayer = dayLayer?.get(property.id);
            const described = selectable || rowLayer !== undefined;
            return (
              <div
                key={property.id}
                role="group"
                aria-label={property.name}
                className="host-timeline__row"
                style={rowStyle}
                data-testid="timeline-row"
                data-property-id={property.id}
                data-paused={paused || undefined}
                data-drop-target={dropRow === property.id || undefined}
                data-highlight={highlightPropertyId === property.id || undefined}
                {...dropHandlers(property.id)}
              >
                <div className="host-timeline__label">
                  {photosByProperty && !planner ? <PropertyThumb hideFallback photoUrls={photosByProperty.get(property.id)} className="host-timeline__thumb h-8 w-10 rounded-md [&_svg]:size-4" /> : null}
                  {planner && property.shortCode ? <span className="planner-code" data-testid="planner-short-code">{property.shortCode}</span> : null}
                  <div className="host-timeline__label-text">
                    <Link to={propertyPath(property.id)} className="host-timeline__name" title={property.name}>
                      {planner ? plannerNameOf(property) : property.name}
                    </Link>
                    <span className="host-timeline__city">
                      {[property.city, planner ? property.currency : '', !planner && paused ? t('booking.calendar.timeline.paused') : ''].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {planner && paused ? <span className="planner-paused">{t('booking.calendar.timeline.paused')}</span> : null}
                </div>
                <div className="host-timeline__track">
                  <div
                    className="host-timeline__cells"
                    role={described ? 'grid' : undefined}
                    aria-label={described ? t('booking.calendar.day.gridLabel', { property: property.name }) : undefined}
                    aria-hidden={described ? undefined : true}
                    data-testid="timeline-cells"
                  >
                    <div role={described ? 'row' : undefined} className="host-timeline__cells-row">
                      {days.map((day, dayIndex) => {
                        const layer = rowLayer;
                        const underBar = planner && bars.some(({ span }) => !span.clippedEnd && span.index + span.length === dayIndex);
                        const info = layer?.days.get(day);
                        const classes = cn(
                          'host-timeline__cell',
                          isWeekendDay(day) && 'is-weekend',
                          day < today && 'is-past',
                          day === today && 'is-today',
                          underBar && 'is-under-bar',
                          isDaySelected(selection, property.id, day) && 'is-selected',
                        );
                        const content = layer && !(underBar && planner?.phone) && showsPrice(info, day, today) ? (planner?.phone ? <PhoneDayCell info={info} /> : <DayCellContent info={info} currency={layer.currency} zoom={days.length} />) : null;
                        if (!selectable) {
                          return described ? (
                            <div
                              key={day}
                              role="gridcell"
                              className={classes}
                              data-testid="timeline-cell"
                              data-date={day}
                              aria-label={labels.get(`${property.id}|${day}`)}
                            >
                              {content}
                            </div>
                          ) : (
                            <span key={day} className={classes} data-testid="timeline-cell" data-date={day}>
                              {content}
                            </span>
                          );
                        }
                        const isTabbable = tabbable?.propertyId === property.id && tabbable.day === day;
                        return (
                          <div
                            key={day}
                            role="gridcell"
                            tabIndex={isTabbable ? 0 : -1}
                            className={classes}
                            data-testid="timeline-cell"
                            data-cell={`${property.id}|${day}`}
                            data-date={day}
                            aria-selected={isDaySelected(selection, property.id, day)}
                            aria-label={labels.get(`${property.id}|${day}`)}
                            onFocus={() => setActive({ propertyId: property.id, day })}
                            onClick={(event) => onPressDay(property.id, day, event.shiftKey)}
                            onKeyDown={(event) => handleCellKeyDown(event, property.id, day)}
                          >
                            {content}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {planner ? <PlannerActivityMarkers days={days} propertyId={property.id} bars={bars} /> : <TimelineActivityRow days={days} propertyId={property.id} />}
                  {bars.length > 0 ? (
                    <ul className="host-timeline__bars">
                      {bars.map((bar) => (
                        <StayBar
                          key={bar.item.id}
                          bar={bar}
                          propertyName={property.name}
                          days={days.length}
                          focused={bar.item.id === focusId}
                          onOpen={onOpen}
                          planner={planner}
                          dragging={drag?.itemId === bar.item.id}
                          onDragChange={changeDrag}
                        />
                      ))}
                    </ul>
                  ) : null}
                  {chips.length > 0 ? (
                    <ul className="host-timeline__chips">
                      {chips.map((chip) => (
                        <ServiceChip
                          key={chip.item.id}
                          chip={chip}
                          propertyName={property.name}
                          days={days.length}
                          focused={chip.item.id === focusId}
                          onOpen={onOpen}
                        />
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            );
          })),
            ];
          })}
        </div>
      </div>
    </div>
  );
}
