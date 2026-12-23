import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ClipboardList, ExternalLink, FileUp, Landmark, Loader2, type LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { layerIdOf } from '@/features/compliance/lib/layer-address';
import { SWISS_LAYER_KIND, swissLayerPath } from '@/features/compliance/swiss/swiss-layer-address';
import { stateLineOf as swissLineOf } from '@/features/compliance/swiss/swiss-day-text';
import { TICINO_LAYER_KIND, ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';
import { GUEST_REGISTER_LAYER_KIND, guestRegisterLayerPath } from '@/features/properties/lib/guest-register-address';
import { portalLink, regimeFacts } from '@/features/properties/lib/guest-registration-model';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { useGuestRegistration } from '@/queries/guestRegistration';
import { useSwissDay, useTicinoDay } from '@/queries/swissCompliance';
import type { Booking } from '@/types';
import { DetailRow, DetailRows } from './detail-rows';
import { stayDateOf } from '../lib/booking-price';
import { owesSwissNotification, swissNoticeOf, ticinoLineOf, ticinoNoticeOf, type SwissStayNotice } from '../lib/swiss-stay-notice';

type SwissStay = Pick<Booking, 'id' | 'propertyId' | 'checkInDate' | 'status'>;

interface BookingSwissNotificationProps {
  booking: SwissStay;
  ticino: boolean;
  // A wizard keeps the host inside its steps: the arrival opens in a panel over it, the property obligations are another page.
  propertyLink?: boolean;
}

const NOTICE_VARIANTS: Record<SwissStayNotice, BadgeProps['variant']> = {
  notified: 'success',
  toNotify: 'warning',
  overdue: 'destructive',
  fromArrival: 'secondary',
  nothing: 'outline',
};

export function BookingSwissNotification({ booking, ticino, propertyLink = true }: BookingSwissNotificationProps) {
  const { t } = useTranslation();
  const owed = owesSwissNotification(booking.status);

  return (
    <InfoCard divided
      icon={Landmark}
      tone="success"
      title={t(ticino ? 'swiss.property.title' : 'booking.swissNotification.title')}
      data-testid="booking-swiss-notification"
      data-regime={ticino ? 'ticino' : 'canton'}
    >
      <div className="@container space-y-3">
        {!owed ? (
          <p className="text-sm text-muted-foreground" data-testid="booking-swiss-not-owed">
            {t(booking.status === 'Cancelled' ? 'booking.swissNotification.notOwedCancelled' : 'booking.swissNotification.notOwedPending')}
          </p>
        ) : ticino ? (
          <TicinoStay booking={booking} />
        ) : (
          <CantonStay booking={booking} />
        )}
        {propertyLink ? <PropertyObligationsLink propertyId={booking.propertyId} /> : null}
      </div>
    </InfoCard>
  );
}

function useMayReadGuests(): boolean {
  const { hasPermission } = useWorkspace();
  return hasPermission('short-rent', 'guest.read') && hasPermission('short-rent', 'booking.read');
}

function TicinoStay({ booking }: { booking: SwissStay }) {
  const { t, i18n } = useTranslation();
  const mayReadGuests = useMayReadGuests();
  const day = stayDateOf(booking.checkInDate);
  const query = useTicinoDay(mayReadGuests ? booking.propertyId : '', day);

  return (
    <>
      <p className="text-sm">{t('swiss.property.description')}</p>
      {mayReadGuests ? (
        <DayStatus
          query={query}
          problemKeys={TICINO_PROBLEMS}
          render={(data, asOf) => ({ notice: ticinoNoticeOf(data, asOf), line: ticinoLineOf(data, t, i18n.language, asOf), structureMissing: !data.structureId })}
        />
      ) : null}
      {mayReadGuests ? (
        <div className="flex flex-wrap items-center gap-2">
          <LayerLink kind={TICINO_LAYER_KIND} id={layerIdOf(booking.propertyId, day)} to={ticinoLayerPath(booking.propertyId, day)} icon={FileUp} testId="booking-ticino-open" main>
            {t('booking.swissNotification.open')}
          </LayerLink>
        </div>
      ) : null}
    </>
  );
}

function CantonStay({ booking }: { booking: SwissStay }) {
  const { t } = useTranslation();
  const { flags, isLoading } = useFeatureFlags();

  if (isLoading) return <Waiting />;
  if (!flags.guestRegistrationRegimes) return <p className="text-sm" data-testid="booking-swiss-canton-rules">{t('booking.swissNotification.cantonRules')}</p>;
  return <RegimeStay booking={booking} />;
}

function RegimeStay({ booking }: { booking: SwissStay }) {
  const { t, i18n } = useTranslation();
  const mayReadGuests = useMayReadGuests();
  const registration = useGuestRegistration(booking.propertyId);
  const data = registration.data;
  const regime = registration.isError ? null : data?.regime;
  const assisted = regime?.casaZenSupport === 'AssistedNotification' && data?.effectiveDuty !== 'NotRequired';
  const day = stayDateOf(booking.checkInDate);
  const dayQuery = useSwissDay(booking.propertyId, day, { enabled: assisted && mayReadGuests });

  if (registration.isLoading) return <Waiting />;
  if (!data || !regime) return <p className="text-sm" data-testid="booking-swiss-canton-rules">{t('booking.swissNotification.cantonRules')}</p>;

  const facts = regimeFacts(regime, t);
  const portal = assisted ? null : portalLink(regime.portalUrl);

  return (
    <>
      <div data-testid="booking-swiss-regime">
        <DetailRows>
          <DetailRow label={t('guestRegistration.facts.obligation')}>{facts.obligation}</DetailRow>
          <DetailRow label={t('guestRegistration.facts.deadline')}>
            {facts.deadline}
            {facts.deadlineNote ? <span className="sr-only">. {facts.deadlineNote}</span> : null}
          </DetailRow>
          <DetailRow label={t('guestRegistration.facts.channel')}>{facts.channel}</DetailRow>
        </DetailRows>
      </div>

      {data.effectiveDuty === 'NotRequired' ? (
        <p className="text-sm" data-testid="booking-swiss-not-required">
          {t(data.override === 'NotRequired' ? 'guestRegistration.duty.answeredNotRequired' : 'booking.swissNotification.notRequired')}
        </p>
      ) : null}
      {data.effectiveDuty === 'Ask' && data.override === null ? (
        <p className="text-sm" data-testid="booking-swiss-duty-ask">{t('booking.swissNotification.dutyAsk')}</p>
      ) : null}

      {assisted && mayReadGuests ? (
        <DayStatus
          query={dayQuery}
          problemKeys={SWISS_PROBLEMS}
          render={(swissDay, asOf) => ({ notice: swissNoticeOf(swissDay, asOf), line: swissLineOf(swissDay, t, i18n.language, asOf), structureMissing: false })}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {assisted && mayReadGuests ? (
          <LayerLink kind={SWISS_LAYER_KIND} id={layerIdOf(booking.propertyId, day)} to={swissLayerPath(booking.propertyId, day)} icon={FileUp} testId="booking-swiss-open" main>
            {t('booking.swissNotification.open')}
          </LayerLink>
        ) : null}
        {mayReadGuests ? (
          <LayerLink kind={GUEST_REGISTER_LAYER_KIND} id={booking.propertyId} to={guestRegisterLayerPath(booking.propertyId)} icon={ClipboardList} testId="booking-guest-register-open">
            {t('guestRegister.card.open')}
          </LayerLink>
        ) : null}
        {portal ? (
          <Button asChild variant="outline" size="sm" className="min-h-11">
            <a href={portal.href} target="_blank" rel="noopener noreferrer" data-testid="booking-swiss-portal-link">
              {t('guestRegistration.card.openPortal')}
              <ExternalLink aria-hidden="true" className="size-4" />
              <span className="sr-only">({portal.host})</span>
            </a>
          </Button>
        ) : null}
      </div>
    </>
  );
}

interface DayProblemKeys {
  forbidden: string;
  notApplicable: string;
}

const TICINO_PROBLEMS: DayProblemKeys = { forbidden: 'swiss.layer.forbidden', notApplicable: 'swiss.layer.notInTicino' };
const SWISS_PROBLEMS: DayProblemKeys = { forbidden: 'swissNotification.layer.forbidden', notApplicable: 'swissNotification.layer.notApplicable' };

interface DayView {
  notice: SwissStayNotice;
  line: string;
  structureMissing: boolean;
}

interface DayQuery<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  dataUpdatedAt: number;
  refetch: () => unknown;
}

function DayStatus<T>({ query, problemKeys, render }: { query: DayQuery<T>; problemKeys: DayProblemKeys; render: (data: T, asOf: number) => DayView }) {
  const { t } = useTranslation();

  if (query.isLoading) return <Waiting />;
  if (query.isError || !query.data) {
    const status = getHttpStatus(query.error);
    const refusal = status === 403 ? problemKeys.forbidden : status === 422 ? problemKeys.notApplicable : null;
    if (refusal) return <p className="text-sm text-muted-foreground" data-testid="booking-swiss-day-refused">{t(refusal)}</p>;
    return (
      <div className="space-y-2" data-testid="booking-swiss-day-error">
        <p className="text-sm text-destructive">{t('booking.swissNotification.statusError')}</p>
        <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {t('shared.errorState.retry')}
        </Button>
      </div>
    );
  }

  const view = render(query.data, query.dataUpdatedAt);
  return (
    <div className="space-y-1" data-testid="booking-swiss-day">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-sm text-muted-foreground">{t('booking.swissNotification.status')}</span>
        <Badge variant={NOTICE_VARIANTS[view.notice]} data-testid="booking-swiss-notice" data-notice={view.notice}>
          {t(`booking.swissNotification.notice.${view.notice}`)}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{view.line}</p>
      {view.structureMissing ? (
        <div data-testid="booking-ticino-structure-missing">
          <NoticeBar tone="warning">{t('booking.swissNotification.structureMissing')}</NoticeBar>
        </div>
      ) : null}
    </div>
  );
}

function Waiting() {
  const { t } = useTranslation();
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
      {t('booking.swissNotification.loading')}
    </p>
  );
}

interface LayerLinkProps {
  kind: string;
  id: string | null;
  to: string;
  icon: LucideIcon;
  testId: string;
  main?: boolean;
  children: ReactNode;
}

function LayerLink({ kind, id, to, icon: Icon, testId, main = false, children }: LayerLinkProps) {
  const drawer = useDetailDrawer();
  return (
    <Button asChild variant={main ? 'ink' : 'outline'} size="sm">
      <Link
        to={to}
        onClick={(event) => {
          if (id && drawer.open(kind, id, { opener: event.currentTarget })) event.preventDefault();
        }}
        data-testid={testId}
      >
        <Icon aria-hidden="true" className="size-4" />
        {children}
      </Link>
    </Button>
  );
}

function PropertyObligationsLink({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  if (!hasPermission('short-rent', 'property.read')) return null;
  return (
    <p className="-my-2 text-sm">
      <Link to={propertyTabPath(propertyId, 'documents')} className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline" data-testid="booking-swiss-property-link">
        {t('booking.swissNotification.propertyObligations')}
      </Link>
    </p>
  );
}
