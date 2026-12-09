import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { propertyConnectionJourneyPath } from '@/features/properties/properties-paths';
import type { OctorateConnect } from './use-octorate-connect';
import { PropertyPreparationFacts } from './property-preparation-facts';

export function StaffPreparationStatus({ connection, exitPath }: {
  connection: OctorateConnect;
  exitPath?: string;
}) {
  const { t, i18n } = useTranslation();
  const prefix = 'octorate.connect.staffPreparation';
  const total = connection.staffPreparation.length;
  const ready = connection.staffPreparation.filter((row) => row.status === 'Ready').length;
  const awaitingLicenses = total > 0 && connection.staffPreparation.every(
    (row) => row.reason === 'LicensePending' && row.accommodationVerifiedAt,
  );
  const description = connection.staffConnectionUnavailable ? 'staffConnectionUnavailable'
    : awaitingLicenses ? 'awaitingLicenses'
    : connection.awaitingStaffAssignment ? 'waiting'
      : total > 0 && ready === total ? 'ready' : 'partial';

  if (connection.statusUnavailable && !connection.returned) {
    return (
      <Alert variant="danger" title={t(`${prefix}.unavailable`)} action={
        <Button type="button" variant="outline" loading={connection.refreshingStatus} onClick={connection.refreshStatus}>
          {t(`${prefix}.refresh`)}
        </Button>
      } />
    );
  }

  return (
    <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-6" aria-labelledby="octorate-preparation-title">
      <div className="space-y-1">
        <h2 id="octorate-preparation-title" className="text-lg font-semibold">{t(`${prefix}.title`)}</h2>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t(`${prefix}.${description}`)}
        </p>
        {total > 0 && <p className="text-sm font-medium">{t(`${prefix}.readyCount`, { ready, total })}</p>}
      </div>
      {total > 0 && (
        <ul className="divide-y" aria-live="polite">
          {connection.staffPreparation.map((row) => {
            const statusDate = row.lastCheckedAt ?? row.updatedAt;
            const lastChange = statusDate ? formatRomeDateTime(statusDate, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : '';
            const state = t(`${prefix}.states.${row.status}`);
            return (
              <li key={row.propertyId} className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-4">
                <span className="min-w-0 break-words font-medium">{row.propertyName}</span>
                <div className="min-w-0 space-y-1 text-sm">
                  <p>{row.reason ? t(`${prefix}.reasons.${row.reason}`, { defaultValue: state }) : state}</p>
                  {row.reason === 'LicensePending' && <PropertyPreparationFacts evidence={row} />}
                  {lastChange && (
                    <p className="text-muted-foreground">
                      {t(`${prefix}.${row.lastCheckedAt ? 'lastChecked' : 'updated'}`)} <time dateTime={statusDate}>{lastChange}</time>
                    </p>
                  )}
                  {row.status === 'Ready' && connection.phase === 'connected' && (
                    <Button asChild size="sm" variant="outline">
                      <Link to={propertyConnectionJourneyPath(row.propertyId)} aria-label={t(`${prefix}.openPropertyName`, { name: row.propertyName })}>
                        {t(`${prefix}.openProperty`)}
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {connection.statusRefreshFailed && <p role="alert" className="text-sm">{t(`${prefix}.unavailable`)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" loading={connection.refreshingStatus} onClick={connection.refreshStatus}>
          {t(`${prefix}.${connection.refreshingStatus ? 'refreshing' : 'refresh'}`)}
        </Button>
        {exitPath && <Button asChild variant="ghost"><Link to={exitPath}>{t(`${prefix}.exit`)}</Link></Button>}
      </div>
    </section>
  );
}
