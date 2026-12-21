import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { DetailPosition } from '@/components/shared/detail-drawer/detail-position';
import { neighbours } from '@/components/shared/detail-drawer/list-neighbours';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { readListState } from '@/components/shared/list-view/list-state';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { guestsApi } from '@/api/guests.api';
import { asBookingPage, bookingsApi } from '@/api/bookings.api';
import { getHttpStatus } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useProperties } from '@/queries/use-properties';
import type { Guest } from '@/types';
import { GdprTab } from './components/gdpr-tab';
import { GuestDataTab } from './components/guest-data-tab';
import { GuestDocumentStatus } from './components/guest-document-status';
import { hasDocumentOnFile } from './lib/guest-document';
import { GuestDocumentsTab } from './components/guest-documents-tab';
import { GuestStaysTab } from './components/guest-stays-tab';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useGuestsList } from './guests-list';
import { focusStayOf, sortStays } from './lib/guest-stays';
import { GUEST_DRAWER_KIND, GUESTS_PAGE_SIZE, guestsPageQuery } from './lib/guest-panel';
import { guestListFilters } from './lib/guest-list-insights';

const PILL = 'inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset';

const guestQuery = (id: string) => ({ queryKey: ['guests', id], queryFn: () => guestsApi.getById(id) });
const nameOf = (guest: Guest) => `${guest.firstName} ${guest.lastName}`.trim();

export function GuestDrawerTitle({ id }: DetailTitleProps) {
  const { data } = useQuery(guestQuery(id));
  return <>{data ? nameOf(data) : ''}</>;
}

/** The page of Ospiti the list shows now (search and page are in the address), so the arrows follow the list. */
function useShownGuests() {
  const [params] = useSearchParams();
  const insights = useFeatureFlags().flags.guestListInsights === true;
  const list = useGuestsList({ panel: true });
  const state = readListState(list, params);
  const { data } = useQuery(guestsPageQuery(state.q.trim(), state.page, insights ? guestListFilters(state) : undefined));
  return { rows: data?.items ?? [], offset: (state.page - 1) * GUESTS_PAGE_SIZE, total: data?.totalCount ?? 0 };
}

export function GuestDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const { data: guest, isLoading, isError, error, refetch } = useQuery(guestQuery(id));

  if (isLoading) return <SkeletonCard lines={5} label={t('guests.detailPage.loading')} />;
  if (isError && getHttpStatus(error) !== 404) {
    return <ErrorState testId="guest-panel-error" title={t('guests.detailPage.loadError')} error={error} onRetry={() => void refetch()} />;
  }
  if (!guest) {
    return (
      <div className="py-8 text-center" data-testid="guest-panel-not-found">
        <h2 className="mb-2 text-lg font-semibold">{t('guests.notFound')}</h2>
        <p className="text-muted-foreground">{t('guests.notFoundDescription')}</p>
      </div>
    );
  }
  return <GuestPanel guest={guest} />;
}

function GuestPanel({ guest }: { guest: Guest }) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const { rows, offset, total } = useShownGuests();
  const { index, previous, next } = neighbours(rows, guest.id);

  const staysQuery = useQuery({
    queryKey: ['bookings', { guestId: guest.id }],
    queryFn: () => bookingsApi.getByGuestId(guest.id),
  });
  const properties = useProperties({ mode: 'short' });
  const propertyPhotos = useMemo(
    () => new Map(Array.isArray(properties.data) ? properties.data.map((property) => [property.id, property.photoUrls] as const) : []),
    [properties.data],
  );
  const stays = asBookingPage(staysQuery.data).items;
  const realStays = sortStays(stays).filter((stay) => stay.status !== 'Cancelled');
  const focus = focusStayOf(stays, todayInRome());

  const name = nameOf(guest);
  const since = new Date(guest.createdAt).getFullYear();
  const summary = [guest.country, Number.isFinite(since) ? t('guests.panel.since', { year: since }) : ''].filter(Boolean).join(' · ');

  return (
    <div className="space-y-6" data-testid="guest-panel">
      {index >= 0 ? (
        <DetailPosition
          label={t('guests.panel.position', { index: offset + index + 1, count: Math.max(total, rows.length) })}
          previousLabel={t('guests.panel.previous')}
          nextLabel={t('guests.panel.next')}
          onPrevious={previous ? () => drawer.open(GUEST_DRAWER_KIND, previous.id) : undefined}
          onNext={next ? () => drawer.open(GUEST_DRAWER_KIND, next.id) : undefined}
          testId="guest-panel"
        />
      ) : null}

      <div className="flex items-start gap-3">
        {name ? <Monogram name={name} className="size-11 rounded-xl" /> : null}
        <div className="min-w-0 space-y-2">
          {summary ? <p className="text-sm text-muted-foreground" data-testid="guest-panel-summary">{summary}</p> : null}
          <ul role="list" aria-label={t('guests.panel.stateLabel')} className="flex flex-wrap gap-1.5" data-testid="guest-panel-pills">
            {realStays.length > 1 ? (
              <li className={cn(PILL, STATUS_TONE_CLASSES.info)}>{t('guests.panel.recurring', { count: realStays.length })}</li>
            ) : null}
            {focus && focus.phase !== 'past' ? <li className={cn(PILL, STATUS_TONE_CLASSES.success)}>{t(`guests.detailPage.focus.${focus.phase}`)}</li> : null}
            {guest.marketingConsent ? <li className={cn(PILL, STATUS_TONE_CLASSES.neutral)}>{t('guests.panel.marketingConsent')}</li> : null}
            <li className="max-w-full"><GuestDocumentStatus onFile={hasDocumentOnFile(guest)} /></li>
          </ul>
        </div>
      </div>

      {focus?.phase === 'inProgress' ? (
        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={() => drawer.open('booking', focus.booking.id)}
          data-testid="guest-panel-open-stay"
        >
          <CalendarCheck aria-hidden="true" className="me-2 size-4" />
          {t('guests.panel.openStay')}
        </Button>
      ) : null}

      <GuestDataTab guest={guest} stacked />
      <GuestStaysTab
        stays={stays}
        propertyPhotos={propertyPhotos}
        isLoading={staysQuery.isLoading}
        isError={staysQuery.isError && staysQuery.data === undefined}
        error={staysQuery.error}
        onRetry={() => void staysQuery.refetch()}
        withCode
      />
      <GuestDocumentsTab guest={guest} />
      <GdprTab guest={guest} />
    </div>
  );
}
