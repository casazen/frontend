import { useState } from 'react';
import { ChevronLeft, ChevronRight, Inbox, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { SdiOrgUsage } from '@/api/admin.api';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Badge } from '@/components/ui/badge';
import { SkeletonList } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { todayInRome } from '@/lib/stay-dates';
import { useSdiUsage } from '@/queries/use-admin';
import { PlatformBillingHeader } from './components/platform-billing-header';
import { useStaffAccess } from './use-staff-access';

interface Month {
  year: number;
  month: number;
}

function monthOfRome(now: Date = new Date()): Month {
  const [year, month] = todayInRome(now).split('-').map(Number);
  return { year, month };
}

function shiftMonth({ year, month }: Month, by: number): Month {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/**
 * «Consumi SDI» of the staff console (decision of the product owner of 2026-12-04): how many electronic invoices CasaZen sent to the SDI intermediary for each organization in a month of Rome, accepted or refused (the
 * intermediary bills each file), with the organizations that chose CasaZen's channel and sent nothing. It is what the staff reconciles with the intermediary's bill. Behind `sdiChannelChoice` (the route does not exist
 * while it is off). A month in the future is never asked.
 */
export function AdminSdiUsagePage() {
  const { t, i18n } = useTranslation();
  const current = monthOfRome();
  const [shown, setShown] = useState<Month>(current);
  const usage = useSdiUsage(shown.year, shown.month, true);
  const { flags } = useFeatureFlags();
  const allowed = useStaffAccess();
  const servicePath = '/app/admin/settings/e-invoicing-service';
  const isCurrent = shown.year === current.year && shown.month === current.month;
  const label = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(shown.year, shown.month - 1, 1)));
  const rows = usage.data?.organizations ?? [];
  const refused = rows.reduce((sum, row) => sum + row.refused, 0);
  const step = 'inline-flex min-h-9 items-center gap-2 bg-card px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11 max-md:size-11 max-md:justify-center max-md:rounded-md max-md:border max-md:border-input';

  return (
    <div className="space-y-4">
      {flags.staffConsole
        ? <PlatformBillingHeader refreshing={usage.isRefetching} onRefresh={() => void usage.refetch()} />
        : <PageHeader title={t('admin.sdiUsage.title')} description={t('admin.sdiUsage.description')} />}

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t('admin.sdiUsage.month')} className="inline-flex items-stretch overflow-hidden rounded-md border border-input max-md:w-full max-md:items-center max-md:justify-between max-md:border-0">
          <button type="button" className={step} onClick={() => setShown(shiftMonth(shown, -1))} data-testid="sdi-usage-previous">
            <ChevronLeft className="size-4" aria-hidden="true" /><span className="max-md:sr-only">{t('admin.sdiUsage.previous')}</span>
          </button>
          <span className="inline-flex items-center bg-(--ink-700) px-3 text-sm font-semibold text-white max-md:bg-transparent max-md:text-[15px] max-md:text-foreground" aria-live="polite" data-testid="sdi-usage-month">
            {label}
          </span>
          <button type="button" className={step} disabled={isCurrent} onClick={() => setShown(shiftMonth(shown, 1))} data-testid="sdi-usage-next">
            <ChevronRight className="size-4" aria-hidden="true" /><span className="max-md:sr-only">{t('admin.sdiUsage.next')}</span>
          </button>
        </div>
        <span className="text-sm text-muted-foreground max-md:hidden">{t('admin.sdiUsage.romeTime')}</span>
      </div>

      <section aria-labelledby="sdi-usage-title" className="min-w-0 overflow-clip rounded-lg border bg-card max-md:overflow-visible max-md:border-0 max-md:bg-transparent">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5 max-md:px-0 max-md:pb-3 max-md:pt-0">
          <h2 id="sdi-usage-title" className="text-base font-semibold max-md:sr-only">{t('admin.sdiUsage.title')}</h2>
          {usage.data ? (
            <p className="text-[13px] tabular-nums text-muted-foreground max-md:text-sm max-md:text-foreground" data-testid="sdi-usage-total">
              {t('admin.sdiUsage.total', { attempts: usage.data.attempts, accepted: usage.data.accepted, refused })}
            </p>
          ) : null}
        </div>
        <div className="border-t max-md:rounded-lg max-md:border max-md:bg-card">
          {usage.isPending ? (
            <SkeletonList label={t('dataView.loading')} className="p-4" />
          ) : usage.isError || !usage.data ? (
            <ErrorState title={t('admin.sdiUsage.loadError')} onRetry={() => void usage.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState icon={Inbox} title={t('admin.sdiUsage.empty')} description={t('admin.sdiUsage.emptyDescription')} />
          ) : (
            <>
              <table className="w-full table-fixed text-sm max-md:hidden" data-testid="sdi-usage-table">
                <thead>
                  <tr className="border-b bg-surface-2 text-xs text-muted-foreground [&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold">
                    <th scope="col" className="w-2/5 text-left">{t('admin.sdiUsage.table.organization')}</th>
                    <th scope="col" className="text-left">{t('admin.sdiUsage.table.channel')}</th>
                    <th scope="col" className="text-right">{t('admin.sdiUsage.table.attempts')}</th>
                    <th scope="col" className="text-right">{t('admin.sdiUsage.table.accepted')}</th>
                    <th scope="col" className="text-right">{t('admin.sdiUsage.table.refused')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.orgId} className="border-b [&_td]:px-3 [&_td]:py-2" data-testid="sdi-usage-row">
                      <th scope="row" className="break-words px-3 py-2 text-left font-semibold">{row.orgName}</th>
                      <td><Badge variant="outline" className="rounded-full bg-muted font-semibold">{channelName(row)}</Badge></td>
                      <td className="text-right tabular-nums">{row.attempts}</td>
                      <td className="text-right tabular-nums">{row.accepted}</td>
                      <td className="text-right tabular-nums">{row.refused}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-surface-2 font-semibold [&_td]:px-3 [&_td]:py-2.5" data-testid="sdi-usage-total-row">
                    <th scope="row" colSpan={2} className="px-3 py-2.5 text-left">{t('admin.sdiUsage.monthTotal')}</th>
                    <td className="text-right tabular-nums">{usage.data.attempts}</td>
                    <td className="text-right tabular-nums">{usage.data.accepted}</td>
                    <td className="text-right tabular-nums">{refused}</td>
                  </tr>
                </tfoot>
              </table>
              <ul role="list" className="divide-y md:hidden">
                {rows.map((row) => (
                  <li key={row.orgId} className="flex items-center gap-3 px-3.5 py-3">
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block text-[15px] font-semibold">{row.orgName}</span>
                      <span className="text-[13px] text-muted-foreground">
                        {row.attempts ? t('admin.sdiUsage.phoneRow', { channel: channelName(row), attempts: row.attempts, accepted: row.accepted }) : `${channelName(row)} · 0`}
                      </span>
                    </span>
                    <strong className="shrink-0 text-sm tabular-nums">{row.refused ? t('admin.sdiUsage.refusedCount', { count: row.refused }) : <>0<span className="sr-only"> {t('admin.sdiUsage.table.refused')}</span></>}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
      {flags.staffConsole && (
        <div className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground">
          {allowed(servicePath) && (
            <Link to={servicePath} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary-text hover:underline">
              <Settings className="size-4" aria-hidden="true" />{t('nav.adminSdiService')}
            </Link>
          )}
          <span>{t('admin.sdiUsage.billed')}</span>
        </div>
      )}
    </div>
  );

  function channelName(row: SdiOrgUsage) {
    return row.channel === 'CasaZen' || row.channel === 'Own' ? t(`admin.sdiUsage.channel.${row.channel}`) : row.channel;
  }
}
