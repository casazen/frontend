import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { OneByOneDialog } from '@/components/shared/one-by-one-dialog';
import { useOneByOne } from '@/hooks/use-one-by-one';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { ALLOGGIATI_KEY } from '@/queries/use-alloggiati';
import { COMPLIANCE_ARCHIVE_KEY } from '@/queries/compliance-archive';
import type { AlloggiatiSummaryDto } from '@/types/alloggiati.types';

/** A refused booking (409, 422) says nothing of the next one. Anything else is the portal or the connection. */
const portalIsDown = (error: unknown) => ![409, 422, 403, 404].includes(getHttpStatus(error) ?? 0);

export function SendReadyDialog({ rows, onClose }: { rows: AlloggiatiSummaryDto[] | null; onClose: () => void }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const batch = useOneByOne<AlloggiatiSummaryDto>((row) => alloggiatiApi.send(row.bookingId), portalIsDown);
  const start = async () => {
    await batch.start(rows ?? []);
    for (const key of [ALLOGGIATI_KEY, 'compliance', COMPLIANCE_ARCHIVE_KEY]) void client.invalidateQueries({ queryKey: [key] });
  };
  const close = () => {
    batch.reset();
    onClose();
  };

  return (
    <OneByOneDialog
      open={rows !== null}
      onClose={close}
      onStart={() => void start()}
      run={batch.state}
      title={t('alloggiatiPage.send.title', { count: rows?.length ?? 0 })}
      description={t('alloggiatiPage.send.description')}
      confirmLabel={t('alloggiatiPage.send.confirm')}
      summary={(run) => (run.done > 0 ? t('alloggiatiPage.send.done', { count: run.done }) : t('alloggiatiPage.send.none'))}
      stoppedNote={t('istatPage.ross.send.stopped')}
      labelOf={(row) => `${row.guestName}, ${row.propertyName}`}
      reasonOf={(error) => getProblemMessage(error, t) ?? t('alloggiatiPage.send.failed')}
    >
      <ul className="max-h-60 list-disc space-y-1 overflow-y-auto pl-5 text-sm">
        {(rows ?? []).map((row) => <li key={row.bookingId}>{row.guestName}, {row.propertyName}</li>)}
      </ul>
    </OneByOneDialog>
  );
}
