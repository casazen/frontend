import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { swissComplianceApi } from '@/api/swissCompliance.api';
import { Button } from '@/components/ui/button';
import { dayStateOf, groupRowsOf, missingKeysOf } from '@/features/compliance/ticino/ticino-day-model';
import { closedLineOf } from '@/features/compliance/ticino/ticino-day-text';
import { dayOf } from '@/features/todo/lib/todo-model';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { useTicinoDay } from '@/queries/swissCompliance';
import type { TicinoNotificationDay } from '@/types/swissCompliance.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelNote } from '../panel-parts';
import { StayGuestsPanel } from '../stay-guests-panel';
import { ProofFile } from './proof-file';

export default function TicinoPanel() {
  const { t, i18n } = useTranslation();
  const { item } = usePanel();
  const day = dayOf(item.row.source?.activity?.entityType ?? '') ?? undefined;
  const query = useTicinoDay(item.propertyId ?? '', day);
  if (!query.data) return <PanelFrame loading={query.isPending} failed={query.isError && { error: getProblemMessage(query.error, t), onRetry: () => void query.refetch() }} />;
  const incomplete = query.data.issues[0];
  if (query.data.alreadyDeclared || dayStateOf(query.data) !== 'open') return <PanelFrame><PanelNote>{closedLineOf(query.data, t, i18n.language) ?? t('swiss.day.none')}</PanelNote></PanelFrame>;
  if (incomplete) {
    return (
      <StayGuestsPanel key={incomplete.bookingId} bookingId={incomplete.bookingId} submitLabel={t('panels.law.ticino.saveGuests')} afterSave={async () => { await query.refetch(); }}
        intro={() => <PanelNote tone="warn">{t('panels.law.ticino.incomplete', { name: incomplete.guestName, fields: missingKeysOf(incomplete.missing).map((key) => t(key)).join(', ') })}</PanelNote>} />
    );
  }
  if (!query.data.structureId) return <PanelFrame><PanelNote tone="warn">{t('swiss.structureId.missing')}</PanelNote></PanelFrame>;
  return <Notify day={query.data} />;
}

function Notify({ day }: { day: TicinoNotificationDay }) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const [downloaded, setDownloaded] = useState(day.fileGeneratedCount > 0);
  const [uploaded, setUploaded] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const portal = /^https:\/\//i.test(day.portalUrl) ? day.portalUrl : null;
  const groups = groupRowsOf(day);

  const download = () => void action.run(async () => {
    saveBlobAs(await swissComplianceApi.downloadTicinoFile(day.propertyId, { reportDate: day.day, format: 'csv', confirmRegenerate: false }), `notifiche-ti-${day.day}.csv`);
    setDownloaded(true);
  }, { key: 'download', fallback: t('swiss.file.downloadFailed') });
  const declare = () => void action.run(async () => {
    const filed = receipt ? await swissComplianceApi.uploadReceipt(day.propertyId, { type: 'Police', reportDate: day.day, reference: day.reference, file: receipt }) : null;
    await swissComplianceApi.declareTicinoDay(day.propertyId, { arrivalDay: day.day, receiptId: filed?.id });
    return { title: t('panels.law.ticino.done'), body: item.row.property?.name };
  }, { fallback: t('swiss.declare.failed') });

  return (
    <PanelFrame action={action} submitLabel={t('swiss.declare.action')} onSubmit={declare}>
      <ol className="list-decimal space-y-5 pl-5 marker:font-semibold">
        <li className="space-y-2">
          <p className="font-semibold">{t('panels.law.ticino.file')}</p>
          <Button type="button" variant="outline" className="min-h-11" data-panel-needed={downloaded ? undefined : ''} loading={action.busy === 'download'} onClick={download} data-testid="ticino-download">{t('swiss.file.download')}</Button>
          {groups.length > 0 ? <p className="text-sm text-muted-foreground">{t('swiss.file.groupSheetHint')}</p> : null}
        </li>
        <li className="space-y-2">
          <p className="font-semibold">{t('panels.law.ticino.upload')}</p>
          {portal ? <Button asChild variant="outline" className="min-h-11"><a href={portal} target="_blank" rel="noopener noreferrer">{t('swiss.portal.open')}<ExternalLink aria-hidden="true" /></a></Button> : null}
          <p className="text-sm text-muted-foreground">{t('swiss.portal.privacy')}</p>
        </li>
        <li className="space-y-2">
          <p className="font-semibold">{t('panels.law.ticino.receipt')}</p>
          <ProofFile file={receipt} onFile={setReceipt} optional title={t('panels.law.ticino.receiptDrop')} />
        </li>
      </ol>
      <PanelCheck needed={!uploaded} title={t('panels.law.ticino.accepted')} checked={uploaded} onChange={(event) => setUploaded(event.target.checked)} />
    </PanelFrame>
  );
}
