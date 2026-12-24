import { CircleCheck, Clock, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Monogram } from '@/components/shared/monogram';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useStaffDashboard } from '@/queries/use-admin-console';
import type { StaffNewWorkspace, StaffPlatformInvoicing } from '@/api/admin-console.api';
import { useStaffAccess } from '../use-staff-access';

const WORKSPACES = '/app/admin/workspaces';
const INVOICING_SETTINGS = '/app/admin/settings/invoicing';
const PLATFORM_INVOICES = '/app/admin/billing';
const KNOWN_STATES = ['no_property', 'channels_to_connect', 'to_complete', 'active', 'supplier_to_activate', 'supplier_suspended'];
const DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' };
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
const PILL = 'gap-1 whitespace-nowrap rounded-full font-semibold';
const TEXT_LINK = 'inline-flex min-h-11 items-center gap-1.5 rounded text-sm text-primary-text outline-none focus-visible:ring-2 focus-visible:ring-ring';

function lastSentLabel(when: string, language: string, now: Date, t: TFunction) {
  const day = formatRomeDateTime(when, language, DAY);
  const time = formatRomeDateTime(when, language, TIME);
  return day === formatRomeDateTime(now.toISOString(), language, DAY)
    ? t('admin.dashboard.platformInvoicing.today', { time })
    : t('admin.dashboard.platformInvoicing.onDay', { day, time });
}

function ActivationPill({ state }: { state: string }) {
  const { t } = useTranslation();
  const active = state === 'active';
  const Icon = active ? CircleCheck : Clock;
  return (
    <Badge variant={active ? 'success' : state === 'supplier_suspended' ? 'destructive' : 'warning'} className={PILL}>
      <Icon className="size-3" aria-hidden />
      {t(`admin.dashboard.newWorkspaces.state.${KNOWN_STATES.includes(state) ? state : 'other'}`)}
    </Badge>
  );
}

function NewWorkspaces({ rows, phone }: { rows: StaffNewWorkspace[]; phone: boolean }) {
  const { t, i18n } = useTranslation();
  const created = (row: StaffNewWorkspace) => formatRomeDateTime(row.createdAt, i18n.language, DAY);
  const supplier = (row: StaffNewWorkspace) => row.orgType === 'Supplier' && t('admin.users.directory.Supplier');
  return (
    <Card data-testid="staff-new-workspaces">
      <CardHeader className={phone ? 'px-3.5 pb-2 pt-3' : 'border-b px-5 py-4'}>
        <CardTitle className={phone ? 'text-sm' : 'text-base'}>{t('admin.dashboard.newWorkspaces.title')}</CardTitle>
      </CardHeader>
      <CardContent className={phone ? 'px-3.5 pb-1' : 'px-5 pb-2 pt-4'}>
        {rows.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{t('admin.dashboard.newWorkspaces.empty')}</p>
        ) : phone ? (
          <ul className="divide-y overflow-hidden rounded-lg border">
            {rows.map((row) => (
              <li key={row.orgId} data-testid="staff-new-workspace" className="flex min-h-15 items-center gap-2.5 px-3 py-2">
                <Monogram name={row.name} className="size-10 rounded-full text-xs" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{row.name}</span>
                  {row.contactEmail && <span className="block truncate text-xs text-muted-foreground">{row.contactEmail}</span>}
                  <span className="block text-xs text-muted-foreground">{[supplier(row), created(row)].filter(Boolean).join(' · ')}</span>
                </span>
                <ActivationPill state={row.activationState} />
              </li>
            ))}
          </ul>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t('admin.dashboard.newWorkspaces.workspace')}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t('admin.dashboard.newWorkspaces.activation')}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t('admin.dashboard.newWorkspaces.created')}</th>
              </tr>
            </thead>
            <tbody className="divide-y border-b">
              {rows.map((row) => (
                <tr key={row.orgId} data-testid="staff-new-workspace">
                  <td className="px-3 py-2.5 [overflow-wrap:anywhere]">
                    <span className="block font-semibold">{row.name}</span>
                    {(row.contactEmail || supplier(row)) && (
                      <span className="block text-xs text-muted-foreground">{[supplier(row), row.contactEmail].filter(Boolean).join(' · ')}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5"><ActivationPill state={row.activationState} /></td>
                  <td className="px-3 py-2.5 tabular-nums">{created(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Link to={WORKSPACES} className={`${TEXT_LINK} underline underline-offset-2`}>
          {t('admin.dashboard.newWorkspaces.all')}{phone && <span aria-hidden="true">›</span>}
        </Link>
      </CardContent>
    </Card>
  );
}

function PlatformInvoicing({ state, canConfigure, canOpenInvoices, phone }: { state: StaffPlatformInvoicing; canConfigure: boolean; canOpenInvoices: boolean; phone: boolean }) {
  const { t, i18n } = useTranslation();
  const rejected = state.rejected.toLocaleString(i18n.language);
  const lastSent = state.lastSentAt ? lastSentLabel(state.lastSentAt, i18n.language, new Date(), t) : t('admin.dashboard.platformInvoicing.never');
  const environment = state.sandbox ? t('admin.dashboard.platformInvoicing.sandbox') : t('admin.dashboard.platformInvoicing.live');
  const stopped = !state.channelReady
    ? t('admin.dashboard.platformInvoicing.notReady')
    : state.sendingEnabled ? null : t('admin.dashboard.platformInvoicing.paused');
  return (
    <Card data-testid="staff-platform-invoicing">
      <CardHeader className={phone ? 'px-3.5 pb-2 pt-3' : 'border-b px-5 py-4'}>
        <CardTitle className={phone ? 'text-sm' : 'text-base'}>{t('admin.dashboard.platformInvoicing.title')}</CardTitle>
      </CardHeader>
      <CardContent className={phone ? 'px-3.5 pb-1' : 'px-5 pb-2 pt-4'}>
        {phone ? (
          <p className="text-[13px]">
            {[
              t('admin.dashboard.platformInvoicing.phoneChannel'), environment.toLocaleLowerCase(i18n.language), stopped,
              state.lastSentAt ? t('admin.dashboard.platformInvoicing.phoneLastSent', { when: lastSent }) : lastSent.toLocaleLowerCase(i18n.language),
            ].filter(Boolean).join(' · ')}
          </p>
        ) : <>
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm [&>dd]:text-right [&>dd]:font-medium [&>dt]:text-muted-foreground">
          <dt>{t('admin.dashboard.platformInvoicing.channel')}</dt>
          <dd className="flex flex-wrap items-center justify-end gap-1">
            Openapi · <Badge variant={state.sandbox ? 'warning' : 'success'} className={PILL}>{environment}</Badge>
            {stopped && <Badge variant="warning" className={PILL}>{stopped}</Badge>}
          </dd>
          <dt>{t('admin.dashboard.platformInvoicing.lastSent')}</dt>
          <dd className="tabular-nums">{lastSent}</dd>
          <dt>{t('admin.dashboard.platformInvoicing.rejected')}</dt>
          <dd className="tabular-nums">
            {canOpenInvoices && state.rejected > 0 ? (
              <Link to={`${PLATFORM_INVOICES}?chip=rejected`} className="text-primary-text underline underline-offset-2">{rejected}</Link>
            ) : rejected}
          </dd>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">{t('admin.dashboard.platformInvoicing.note')}</p>
        </>}
        {canConfigure && (
          <Link to={INVOICING_SETTINGS} className={`${TEXT_LINK} font-semibold hover:underline`}>
            {!phone && <Settings className="size-3.5" aria-hidden />}
            {t('admin.dashboard.platformInvoicing.configure')}{phone && <span aria-hidden="true">›</span>}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

// Read-only extras of the staff console: a failed read hides them and leaves the overview whole.
export function StaffDashboardPanels() {
  const allowed = useStaffAccess();
  const phone = useMediaQuery(PHONE_QUERY);
  const showWorkspaces = allowed(WORKSPACES);
  const { data } = useStaffDashboard(true);
  if (!data) return null;
  const invoicing = data.platformInvoicing;
  if (!showWorkspaces && !invoicing) return null;
  return (
    <div className="grid grid-cols-1 items-start gap-2.5 md:gap-5 lg:grid-cols-2">
      {showWorkspaces && <NewWorkspaces rows={data.newWorkspaces} phone={phone} />}
      {invoicing && (
        <PlatformInvoicing state={invoicing} canConfigure={allowed(INVOICING_SETTINGS)} canOpenInvoices={allowed(PLATFORM_INVOICES)} phone={phone} />
      )}
    </div>
  );
}
