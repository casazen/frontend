import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { OctorateConnect } from './use-octorate-connect';

export function StaffPreparationStatus({ connection, exitPath }: {
  connection: OctorateConnect;
  exitPath?: string;
}) {
  const { t } = useTranslation();
  const prefix = 'octorate.connect.staffPreparation';
  const description = connection.staffConnectionUnavailable ? 'staffConnectionUnavailable'
    : connection.awaitingStaffAssignment ? 'waiting' : 'partial';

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
      </div>
      {connection.staffPreparation.length > 0 && (
        <ul className="divide-y" aria-live="polite">
          {connection.staffPreparation.map((row) => {
            const stateLabel = row.status === 'WaitingForLicense' && !row.hasSupplierReference
              ? t(`${prefix}.states.AwaitingSupplierReference`)
              : t(`${prefix}.states.${row.status}`);
            return (
              <li key={row.propertyId} className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-4">
                <span className="break-words font-medium">{row.propertyName}</span>
                <span className="text-sm text-muted-foreground">{stateLabel}</span>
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
