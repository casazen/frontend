import type { ReactNode } from 'react';
import { CreditCard, Network, PenLine, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { cn } from '@/lib/utils';
import { BOOKING_AMOUNT_SOURCES, type Booking, type BookingAmountSource } from '@/types';
import { bookingSourceName, CHANNEL_ICONS, channelOf } from '../lib/ota-stay';
import { ChannelLogo } from './channel-logo';

export const FACT_LINK = 'inline-flex min-h-11 items-center break-all font-medium text-primary-text underline underline-offset-4 hover:no-underline md:min-h-0';

/**
 * Things a booking says, one per row, without a box around them: the name above its value on a phone, side by side from `sm`.
 * A long value (an e-mail, a name with no space) wraps instead of pushing the page sideways.
 */
export function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('min-w-0 space-y-3', className)}>{children}</dl>;
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5 sm:grid-cols-[minmax(7rem,11rem)_minmax(0,1fr)] sm:gap-x-6">
      <dt className="text-sm text-foreground/70 sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function OtaBadge() {
  const { t } = useTranslation();
  return (
    <span
      data-testid="booking-ota-badge"
      className={cn('inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', STATUS_TONE_CLASSES.info)}
    >
      {t('booking.list.otaBadge')}
    </span>
  );
}

/**
 * The channel by its logo when it is a portal with one (Airbnb, Booking.com...), or by the logo of the site the guest booked on (the agency's or
 * CasaZen's, from `origin`): the brand is read before the word. Otherwise its icon and its name.
 * The logo is looked up by the code of the channel, never by its name: a portal with no channel of its own is named by the channel manager
 * («Hotels», «Smith»), and that name would find the logo of another portal.
 */
export function ChannelName({
  name,
  brand,
  origin,
  icon: Icon,
  testId,
}: {
  name: string;
  brand: string | null | undefined;
  origin?: string | null;
  icon: LucideIcon;
  testId?: string;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2" data-testid={testId}>
      <ChannelLogo
        brand={brand}
        origin={origin}
        label={name}
        className="-my-1"
        fallback={
          <>
            <Icon className="size-4 shrink-0 text-foreground/70" aria-hidden="true" />
            <span className="break-words">{name}</span>
          </>
        }
      />
    </span>
  );
}

export function BookingSourceValue({ booking }: { booking: Pick<Booking, 'source' | 'icalFeedId' | 'channelLabel' | 'otaSource' | 'origin'> }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
      <ChannelName
        name={bookingSourceName(booking, t)}
        brand={booking.source}
        origin={booking.origin}
        icon={CHANNEL_ICONS[channelOf(booking.source)]}
        testId="booking-detail-source"
      />
      {booking.otaSource ? <OtaBadge /> : null}
    </span>
  );
}

const AMOUNT_SOURCE_ICONS: Record<BookingAmountSource, LucideIcon> = { Stripe: CreditCard, ChannelManager: Network, Manual: PenLine };

const isAmountSource = (source: string | null | undefined): source is BookingAmountSource =>
  !!source && (BOOKING_AMOUNT_SOURCES as readonly string[]).includes(source);

/**
 * Where a figure comes from (AC-NF77-4, AC-NF77-5): Stripe (by its logo), the channel manager or the host's own entry, as an icon and a word and
 * never as a color. A source this client does not know draws nothing: a figure with no tag is better than a wrong one.
 */
export function AmountSourceTag({ source }: { source: string | null | undefined }) {
  const { t } = useTranslation();
  if (!isAmountSource(source)) return null;
  const Icon = AMOUNT_SOURCE_ICONS[source];
  const name = t(`booking.amountSource.${source}`);
  const tag = (
    <span className={cn('inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS_TONE_CLASSES.neutral)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
  return (
    <span data-testid="booking-amount-source" data-source={source} className="inline-flex max-w-full">
      <span className="sr-only">{t('booking.detailPage.source')}: </span>
      {source === 'Stripe' ? <BrandLogo brand="Stripe" variant="chip" label={name} className="h-5 w-12" fallback={tag} /> : tag}
    </span>
  );
}

export function AmountSourceLine({ source, className }: { source: string | null | undefined; className?: string }) {
  if (!isAmountSource(source)) return null;
  return (
    <span className={cn('flex justify-end', className)}>
      <AmountSourceTag source={source} />
    </span>
  );
}

export function Amount({
  label,
  labelTestId,
  source,
  icon: Icon,
  children,
}: {
  label: string;
  labelTestId?: string;
  source?: string | null;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex min-w-0 justify-between gap-4', Icon ? 'items-center rounded-xl bg-background px-3 py-2' : 'items-baseline')}>
      <dt className={cn('min-w-0 break-words text-sm', Icon ? 'flex items-center gap-3 text-foreground/80' : 'text-foreground/70')} data-testid={labelTestId}>
        {Icon ? (
          <span aria-hidden="true" className="cz-icon-tile rounded-lg bg-card text-primary-text [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]">
            <Icon strokeWidth={1.75} />
          </span>
        ) : null}
        {label}
      </dt>
      <dd className="shrink-0 text-right tabular-nums">
        {children}
        <AmountSourceLine source={source} className="mt-0.5" />
      </dd>
    </div>
  );
}
