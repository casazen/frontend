import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ProofArchiveTable } from '@/features/compliance/components/proof-archive-table';
import { getHttpStatus } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useBookingCompliance, useDownloadProof } from '@/queries/compliance-archive';
import type { ComplianceSendLogLine } from '@/types';

const LONG_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
const LONG_DATE_TIME: Intl.DateTimeFormatOptions = { ...LONG_DATE, hour: '2-digit', minute: '2-digit' };

const LOG_KINDS: ReadonlySet<string> = new Set(['AlloggiatiGuests', 'IstatPeriod', 'TouristTaxPeriod', 'DocumentsDeleted']);
const LOG_SENDERS: ReadonlySet<string> = new Set(['CasaZen', 'ChannelManager', 'Manual']);

function newestFirst<T>(items: readonly T[], when: (item: T) => string): T[] {
  return [...items].sort((left, right) => Date.parse(when(right)) - Date.parse(when(left)));
}

function SendLogRow({ line }: { line: ComplianceSendLogLine }) {
  const { t, i18n } = useTranslation();
  const kind = LOG_KINDS.has(line.kind) ? line.kind : 'other';
  const sender = LOG_SENDERS.has(line.sender) ? line.sender : 'other';
  const when = formatRomeDateTime(line.sentAt, i18n.language, line.sender === 'Manual' ? LONG_DATE : LONG_DATE_TIME);

  return (
    <li className="min-w-0 space-y-0.5 py-3 first:pt-1 last:pb-0" data-testid={`send-log-row-${line.id}`}>
      <p className="break-words text-sm font-semibold">{t(`complianceArchive.booking.log.kind.${kind}`)}</p>
      <p className="break-words text-[0.8125rem] text-foreground/70">
        {kind === 'DocumentsDeleted'
          ? t('complianceArchive.booking.log.doneByCasaZen')
          : sender === 'Manual' && line.sentBy
            ? t('complianceArchive.booking.log.sender.ManualBy', { name: line.sentBy })
            : t(`complianceArchive.booking.log.sender.${sender}`)}
        {line.reference ? ` · ${t('complianceArchive.booking.log.reference', { reference: line.reference })}` : ''}
        {` · ${when}`}
      </p>
    </li>
  );
}

interface BookingComplianceRecordsProps {
  bookingId: string;
  enabled: boolean;
}

/**
 * What CasaZen holds for one stay (E20/F01/US02, NF-47): the proofs of its arrival day and the log of what was sent for it, newest first, with the download of each
 * proof (`GET /api/bookings/{id}/compliance`, the way the archive of the proofs lists them: one component, not a copy). It shows only what the server holds and says so
 * when there is nothing: no proof is invented and none is inferred from the log. It reads again whenever the page opens and when an event of the stay arrives, so an open
 * page shows a new receipt without a reload. A stay that is not found (404) is told so whatever the cache still holds, and a read that fails is never shown as an empty list.
 */
export function BookingComplianceRecords({ bookingId, enabled }: BookingComplianceRecordsProps) {
  const { t } = useTranslation();
  const archive = useBookingCompliance(bookingId, enabled);
  const download = useDownloadProof();
  const proofsTitleId = useId();
  const logTitleId = useId();

  if (!enabled) return null;

  if (archive.isError && getHttpStatus(archive.error) === 404) {
    return (
      <p className="text-sm text-foreground/70" data-testid="booking-records-not-found">
        {t('complianceArchive.booking.notFound')}
      </p>
    );
  }

  if (!archive.data) {
    return archive.isError ? (
      <div className="space-y-2" data-testid="booking-records-error">
        <p role="alert" className="text-sm text-destructive">
          {t('complianceArchive.booking.loadError')}
        </p>
        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => void archive.refetch()}>
          {t('complianceArchive.booking.retry')}
        </Button>
      </div>
    ) : (
      <p role="status" aria-busy="true" className="text-sm text-foreground/70" data-testid="booking-records-loading">
        {t('complianceArchive.booking.loading')}
      </p>
    );
  }

  const proofs = newestFirst(archive.data.proofs ?? [], (entry) => entry.receivedAt);
  const log = newestFirst(archive.data.sendLog ?? [], (line) => line.sentAt);

  return (
    <div className="space-y-5" data-testid="booking-compliance-records">
      {archive.isError ? (
        <div className="flex flex-wrap items-center gap-2" role="status" data-testid="booking-records-stale">
          <p className="text-sm text-foreground/70">{t('complianceArchive.booking.stale')}</p>
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => void archive.refetch()}>
            {t('complianceArchive.booking.retry')}
          </Button>
        </div>
      ) : null}

      <section aria-labelledby={proofsTitleId} className="min-w-0 space-y-2">
        <h3 id={proofsTitleId} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('complianceArchive.booking.proofsTitle')}
        </h3>
        {proofs.length > 0 ? (
          <ProofArchiveTable items={proofs} downloading={download.isPending} onDownload={(entry) => download.mutate(entry)} />
        ) : (
          <p className="text-sm text-foreground/70" data-testid="booking-proofs-empty">
            {t('complianceArchive.booking.proofsEmpty')}
          </p>
        )}
      </section>

      <section aria-labelledby={logTitleId} className="min-w-0 space-y-2">
        <h3 id={logTitleId} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('complianceArchive.booking.logTitle')}
        </h3>
        {log.length > 0 ? (
          <ul className="divide-y divide-[var(--stone-100)]" aria-label={t('complianceArchive.booking.logLabel')} data-testid="booking-send-log">
            {log.map((line) => (
              <SendLogRow key={line.id} line={line} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-foreground/70" data-testid="booking-log-empty">
            {t('complianceArchive.booking.logEmpty')}
          </p>
        )}
      </section>
    </div>
  );
}
