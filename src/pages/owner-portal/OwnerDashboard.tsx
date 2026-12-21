import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Building2, CalendarDays, LayoutDashboard, ReceiptText } from 'lucide-react';
import { FocusBlock } from '@/components/shared/calm';
import { EmptyState } from '@/components/shared/empty-state';
import { SkeletonCard } from '@/components/ui/skeleton';
import { currentData } from '@/features/owner-portal/owner-portal-model';
import { periodLabel, sortedStatements } from '@/features/owner-portal/owner-statement-model';
import { PortalPageHeading, PortalReadProblem } from '@/features/owner-portal/portal-parts';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { formatStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { FourteenDayStrip, LastStatementCard, UpcomingStays } from '@/features/owner-portal/owner-dashboard-blocks';
import { firstNameOf, greetingPlaces } from '@/features/owner-portal/owner-dashboard-model';
import { useOwnerBookingsOpen, useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { DocumentsToRead, NextPayoutCard, PropertiesMonthTable, SummaryFigures, SummaryLastStatementCard } from '@/features/owner-portal/owner-summary-blocks';
import { useCurrentOwnerSummary } from '@/features/owner-portal/owner-summary-model';
import { useAuth } from '@/hooks/use-auth';
import { useOwnerProperties, useOwnerStatements } from '@/queries/ownerPortal';

const PUBLISHED_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

function LatestStatementFocus() {
  const { t, i18n } = useTranslation();
  const statements = currentData(useOwnerStatements());
  const latest = statements ? sortedStatements(statements).find((statement) => !statement.superseded) : undefined;
  if (!latest) return null;

  const language = i18n.language;
  const period = periodLabel(latest.year, latest.month, language);
  const published = t('ownerPortal.accounting.publishedOn', { date: formatStayDate(romeDateOf(latest.publishedAt), language, PUBLISHED_DATE) });
  return (
    <FocusBlock
      icon={ReceiptText}
      title={t('ownerPortal.accounting.statementTitle', { period })}
      body={latest.agencyName ? `${published} · ${latest.agencyName}` : published}
      primary={{ label: t('ownerPortal.accounting.open'), href: ownerPortalPaths.statement(latest.statementId), testId: 'owner-home-latest-statement' }}
      data-testid="owner-home-focus"
    />
  );
}

function GreetingHeading({ names }: { names: string[] }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const values = {
    name: firstNameOf(user),
    places: greetingPlaces(names, i18n.language, t('ownerPortal.layout.dashboard.yourPropertiesInline')),
    month: formatStayDate(todayInRome(), i18n.language, { month: 'long' }),
  };
  const greeting = values.name ? t('ownerPortal.layout.dashboard.greeting', values) : t('ownerPortal.layout.dashboard.greetingNoName', values);
  return <PortalPageHeading icon={LayoutDashboard} title={t('ownerPortal.shell.nav.home')} description={greeting} />;
}

/**
 * Owner portal overview (ADR-011-R8, E07/F07/US01/T03): the list of the owner's properties, each one a link to its page, with the number of its bookings.
 *
 * It draws NO number of occupancy, revenue, ADR or RevPAR and no trend, and no amount of money: the Home's service (`IHostDashboardService`) that works them out still reads under the
 * tenant filter of the request and answers nothing for an owner (S101 follow-up), so the overview, the trend and the occupancy of a property are empty or zero for every owner, and the
 * sums of a property are the whole price the guests paid, with no currency and no share of the owner. A zero in the place of a figure that is missing says what is not true, so the page
 * draws none (`useOwnerOverview` and `useOwnerTrend` stay in the queries for the page that draws them once the service answers). It does not say so in a notice either (UX round 3): a page
 * of the portal shows what there is, and what the portal does not show is not a thing to read on every visit.
 * A property is a link (a card that only listens to the pointer would be out of reach of the keyboard), and every part that cannot be read says so: it never reads as «nothing to show».
 */
export function OwnerDashboard() {
  const { t } = useTranslation();
  const properties = useOwnerProperties();
  const list = properties.data;
  const layout = useOwnerPortalLayout();
  const bookingsOpen = useOwnerBookingsOpen();
  const summary = useCurrentOwnerSummary();
  const statementsName = t(bookingsOpen ? 'ownerPortal.shell.nav.statements' : 'ownerPortal.shell.nav.accounting');
  const summaryLast = summary?.currencies.some((item) => item.lastStatement) ?? false;

  return (
    <div className="space-y-6">
      {layout ? (
        <GreetingHeading names={(list ?? []).map((property) => property.propertyName)} />
      ) : (
        <PortalPageHeading icon={Building2} title={t('ownerPortal.dashboard.title')} />
      )}

      {layout ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {summary && summaryLast ? <SummaryLastStatementCard summary={summary} statementsName={statementsName} /> : <LastStatementCard statementsName={statementsName} />}
          {summary ? <NextPayoutCard summary={summary} /> : null}
        </div>
      ) : <LatestStatementFocus />}

      {layout && summary ? <SummaryFigures summary={summary} propertyCount={list?.length ?? 0} /> : null}

      <section className="space-y-4" aria-labelledby="owner-properties-title">
        <h2 id="owner-properties-title" className={layout ? 'text-lg font-semibold' : 'sr-only'}>
          {t('ownerPortal.dashboard.yourProperties')}
        </h2>
        {properties.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : properties.isError ? (
          <PortalReadProblem
            error={properties.error}
            failedTitle={t('ownerPortal.dashboard.error')}
            onRetry={() => void properties.refetch()}
            testId="owner-properties-error"
          />
        ) : !list || list.length === 0 ? (
          <EmptyState icon={Building2} title={t('ownerPortal.dashboard.noProperties')} description={t('ownerPortal.dashboard.emptyHint')} />
        ) : layout && summary ? (
          <PropertiesMonthTable properties={list} summary={summary} />
        ) : (
          <ul className="divide-y border-y" data-testid="owner-properties">
            {list.map((property) => (
              <li key={property.propertyId} className="grid min-w-0 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <h3 className="min-w-0 text-lg font-semibold">
                    <Link
                      to={ownerPortalPaths.property(property.propertyId)}
                      className="inline-flex min-h-11 min-w-0 items-center gap-1 break-words hover:underline"
                    >
                      {property.propertyName}<ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                    </Link>
                  </h3>
                  <p className="break-words text-sm text-muted-foreground">{property.address}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                  <dl className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <dt className="text-muted-foreground">{t('ownerPortal.dashboard.bookings')}</dt>
                    <dd className="text-xl font-semibold tabular-nums">{property.totalBookings}</dd>
                  </dl>
                  <Link to={ownerPortalPaths.calendar(property.propertyId)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-muted px-3 text-sm font-semibold text-foreground hover:underline">
                    <CalendarDays aria-hidden="true" className="size-4" />
                    {t('ownerPortal.shell.nav.calendar')}
                    <span className="sr-only"> · {property.propertyName}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {layout && list && list.length > 0 ? <FourteenDayStrip properties={list} /> : null}
      {layout && bookingsOpen ? <UpcomingStays /> : null}
      {layout ? <DocumentsToRead /> : null}
    </div>
  );
}
