import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Badge } from '@/components/ui/badge';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useStaffDashboard } from '@/queries/use-admin-console';
import type { StaffNewWorkspace, StaffPlatformInvoicing } from '@/api/admin-console.api';
import { useStaffAccess } from '../use-staff-access';

const WORKSPACES = '/app/admin/workspaces';
const INVOICING_SETTINGS = '/app/admin/settings/invoicing';
const PLATFORM_INVOICES = '/app/admin/billing';
const KNOWN_STATES = ['no_property', 'channels_to_connect', 'to_complete', 'active'];
const DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' };
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

function activationLabel(state: string, t: TFunction) {
  return t(`admin.dashboard.newWorkspaces.state.${KNOWN_STATES.includes(state) ? state : 'other'}`);
}

function lastSentLabel(when: string, language: string, now: Date, t: TFunction) {
  const day = formatRomeDateTime(when, language, DAY);
  const time = formatRomeDateTime(when, language, TIME);
  return day === formatRomeDateTime(now.toISOString(), language, DAY)
    ? t('admin.dashboard.platformInvoicing.today', { time })
    : t('admin.dashboard.platformInvoicing.onDay', { day, time });
}

function NewWorkspaces({ rows }: { rows: StaffNewWorkspace[] }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="py-3" data-testid="staff-new-workspaces">
      <h2 className="mb-1 text-base font-semibold">{t('admin.dashboard.newWorkspaces.title')}</h2>
      {rows.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{t('admin.dashboard.newWorkspaces.empty')}</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">{t('admin.dashboard.newWorkspaces.workspace')}</th>
              <th scope="col" className="py-1 font-medium">{t('admin.dashboard.newWorkspaces.activation')}</th>
              <th scope="col" className="py-1 text-right font-medium">{t('admin.dashboard.newWorkspaces.created')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.orgId} data-testid="staff-new-workspace">
                <td className="py-2 font-medium">{row.name}</td>
                <td className="py-2">
                  <Badge variant={row.activationState === 'active' ? 'success' : 'secondary'}>{activationLabel(row.activationState, t)}</Badge>
                </td>
                <td className="py-2 text-right tabular-nums">{formatRomeDateTime(row.createdAt, i18n.language, DAY)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Link to={WORKSPACES} className="mt-1 flex min-h-11 items-center justify-between text-sm font-medium text-primary-text hover:underline">
        {t('admin.dashboard.newWorkspaces.all')} <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

function PlatformInvoicing({ state, canConfigure, canOpenInvoices }: { state: StaffPlatformInvoicing; canConfigure: boolean; canOpenInvoices: boolean }) {
  const { t, i18n } = useTranslation();
  const rejected = state.rejected.toLocaleString(i18n.language);
  return (
    <section className="py-3" data-testid="staff-platform-invoicing">
      <h2 className="mb-1 text-base font-semibold">{t('admin.dashboard.platformInvoicing.title')}</h2>
      <dl className="divide-y text-sm">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <dt className="text-muted-foreground">{t('admin.dashboard.platformInvoicing.channel')}</dt>
          <dd>
            {state.sandbox ? t('admin.dashboard.platformInvoicing.sandbox') : t('admin.dashboard.platformInvoicing.live')}
            {!state.channelReady && <> · {t('admin.dashboard.platformInvoicing.notReady')}</>}
            {state.channelReady && !state.sendingEnabled && <> · {t('admin.dashboard.platformInvoicing.paused')}</>}
          </dd>
        </div>
        <div className="flex min-h-10 items-center justify-between gap-3">
          <dt className="text-muted-foreground">{t('admin.dashboard.platformInvoicing.lastSent')}</dt>
          <dd>{state.lastSentAt ? lastSentLabel(state.lastSentAt, i18n.language, new Date(), t) : t('admin.dashboard.platformInvoicing.never')}</dd>
        </div>
        <div className="flex min-h-10 items-center justify-between gap-3">
          <dt className="text-muted-foreground">{t('admin.dashboard.platformInvoicing.rejected')}</dt>
          <dd className="font-semibold tabular-nums">
            {canOpenInvoices && state.rejected > 0 ? (
              <Link to={`${PLATFORM_INVOICES}?chip=rejected`} className="text-primary-text hover:underline">{rejected}</Link>
            ) : rejected}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">{t('admin.dashboard.platformInvoicing.note')}</p>
      {canConfigure && (
        <Link to={INVOICING_SETTINGS} className="mt-1 flex min-h-11 items-center justify-between text-sm font-medium text-primary-text hover:underline">
          {t('admin.dashboard.platformInvoicing.configure')} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}

// Read-only extras of the staff console: a failed read hides them and leaves the overview whole.
export function StaffDashboardPanels() {
  const allowed = useStaffAccess();
  const showWorkspaces = allowed(WORKSPACES);
  const { data } = useStaffDashboard(true);
  if (!data) return null;
  const invoicing = data.platformInvoicing;
  if (!showWorkspaces && !invoicing) return null;
  return (
    <div className="grid gap-x-8 divide-y border-b lg:grid-cols-[1.2fr_1fr] lg:divide-x lg:divide-y-0">
      {showWorkspaces ? <NewWorkspaces rows={data.newWorkspaces} /> : <div />}
      {invoicing && (
        <div className="lg:pl-6">
          <PlatformInvoicing state={invoicing} canConfigure={allowed(INVOICING_SETTINGS)} canOpenInvoices={allowed(PLATFORM_INVOICES)} />
        </div>
      )}
    </div>
  );
}
