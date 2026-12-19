import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2 } from 'lucide-react';
import { CasaZenMark } from '@/components/brand/casazen-mark';
import { PageHeader } from '@/components/layout/page-header';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { todayInRome } from '@/lib/stay-dates';
import { useSdiUsage } from '@/queries/use-admin';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Link } from 'react-router-dom';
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

  return (
    <div className="space-y-6">
      {flags.staffConsole
        ? <PageHeader title={t('admin.billing.title')} description={t('admin.billing.description')} />
        : <PageHeader title={t('admin.sdiUsage.title')} description={t('admin.sdiUsage.description')} />}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setShown(shiftMonth(shown, -1))} data-testid="sdi-usage-previous">
          {t('admin.sdiUsage.previous')}
        </Button>
        <span className="min-w-40 text-center font-medium capitalize" aria-live="polite" data-testid="sdi-usage-month">
          {label}
        </span>
        <Button variant="outline" size="sm" disabled={isCurrent} onClick={() => setShown(shiftMonth(shown, 1))} data-testid="sdi-usage-next">
          {t('admin.sdiUsage.next')}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          {usage.isPending ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : usage.isError || !usage.data ? (
            <div className="space-y-3 py-8 text-center">
              <p role="alert" className="text-destructive">
                {t('admin.sdiUsage.loadError')}
              </p>
              <Button variant="outline" size="sm" onClick={() => void usage.refetch()}>
                {t('admin.sdiUsage.retry')}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {flags.staffConsole && <div className="space-y-1">
                <h2 className="text-lg font-semibold">{t('admin.sdiUsage.title')}</h2>
                <p className="text-sm text-muted-foreground">{t('admin.sdiUsage.description')}</p>
              </div>}
              <p className="text-sm text-muted-foreground" data-testid="sdi-usage-total">
                {t('admin.sdiUsage.total', { attempts: usage.data.attempts, accepted: usage.data.accepted })}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="sdi-usage-table">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 pr-4 font-medium">{t('admin.sdiUsage.table.organization')}</th>
                      <th className="pb-2 pr-4 font-medium">{t('admin.sdiUsage.table.channel')}</th>
                      <th className="pb-2 pr-4 text-right font-medium">{t('admin.sdiUsage.table.attempts')}</th>
                      <th className="pb-2 pr-4 text-right font-medium">{t('admin.sdiUsage.table.accepted')}</th>
                      <th className="pb-2 text-right font-medium">{t('admin.sdiUsage.table.refused')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.data.organizations.map((row) => (
                      <tr key={row.orgId} className="border-b last:border-0" data-testid="sdi-usage-row">
                        <td className="py-3 pr-4 font-medium">
                          <span className="flex items-center gap-2">
                            <Monogram name={row.orgName} className="size-8 rounded-lg text-xs" />
                            <span className="min-w-0 break-words">{row.orgName}</span>
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-muted-foreground">
                          <SdiChannel channel={row.channel} />
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">{row.attempts}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{row.accepted}</td>
                        <td className="py-3 text-right tabular-nums">{row.refused}</td>
                      </tr>
                    ))}
                    {usage.data.organizations.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-muted-foreground">
                          {t('admin.sdiUsage.empty')}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                  {usage.data.organizations.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 font-semibold" data-testid="sdi-usage-total-row">
                        <th scope="row" colSpan={2} className="py-3 pr-4 text-left">{t('admin.sdiUsage.monthTotal')}</th>
                        <td className="py-3 pr-4 text-right tabular-nums">{usage.data.attempts}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{usage.data.accepted}</td>
                        <td className="py-3 text-right tabular-nums">{usage.data.organizations.reduce((sum, row) => sum + row.refused, 0)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      {flags.staffConsole && allowed(servicePath) && (
        <Link to={servicePath} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text hover:underline">{t('nav.adminSdiService')}</Link>
      )}
    </div>
  );
}

function SdiChannel({ channel }: { channel: string }) {
  const { t } = useTranslation();
  if (channel !== 'CasaZen' && channel !== 'Own') return <>{channel}</>;
  return (
    <span className="inline-flex items-center gap-1.5" data-sdi-channel={channel}>
      {channel === 'CasaZen' ? <CasaZenMark size={16} /> : <Building2 aria-hidden="true" className="size-4 shrink-0" />}
      {t(`admin.sdiUsage.channel.${channel}`)}
    </span>
  );
}
