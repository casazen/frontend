import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { complianceArchiveApi } from '@/api/compliance-archive.api';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Input } from '@/components/ui/input';
import { ReceiptCoverageSummary } from '@/features/compliance/components/receipt-coverage-summary';
import { MAX_RECEIPT_FLATS } from '@/features/compliance/lib/archive-model';
import { receiptSummaryRefusal } from '@/features/compliance/lib/receipt-coverage';
import { useFeatureFlagsReadAgain } from '@/hooks/use-feature-flags-read-again';
import { todayInRome } from '@/lib/stay-dates';
import { useComplianceEvidence, useReceiptCoverage } from '@/queries/compliance-archive';
import { useProperties } from '@/queries/use-properties';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelChoices } from '../panel-parts';
import { ProofFile } from './proof-file';

const LINK = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary-text underline underline-offset-3';

/** The receipt of the day the guests arrived. The photos of the documents may be deleted after it, so what it covers is told before saving. */
export function ReceiptUpload({ onBack }: { onBack?: () => void }) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const { flags, settled } = useFeatureFlagsReadAgain();
  const today = todayInRome();
  const propertyId = item.propertyId ?? '';
  const [day, setDay] = useState(item.stay && item.stay.checkIn <= today ? item.stay.checkIn : today);
  const [file, setFile] = useState<File | null>(null);
  const [others, setOthers] = useState<readonly string[]>([]);
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const properties = useProperties({ mode: 'short' }, { fresh: true });
  const archive = useComplianceEvidence({ propertyId, pageSize: 1 });
  const flats = (Array.isArray(properties.data) ? properties.data : []).filter((flat) => flat.id !== propertyId && flat.rentalMode !== 'Long');

  const validDay = day !== '' && day <= today;
  const covered = [propertyId, ...others];
  const coverage = useReceiptCoverage(day, covered, validDay);
  const question = `${day}|${covered.join(',')}`;
  const purge = flags.purgeDocumentsAfterReceipt;
  const mayGoOn = purge && coverage.isError && receiptSummaryRefusal(coverage.error) === undefined;
  const ready = settled && (!purge || coverage.isSuccess || (mayGoOn && confirmedFor === question));
  const portal = archive.data?.alloggiatiPortalUrl.startsWith('https://') ? archive.data.alloggiatiPortalUrl : null;

  const upload = () => void action.run(async () => {
    if (!file) return;
    const saved = await complianceArchiveApi.uploadProof({ propertyId, kind: 'AlloggiatiReceipt', day, file, ...(others.length > 0 ? { propertyIds: covered } : {}) });
    const stays = saved.coveredStays ?? 0;
    return {
      title: t('panels.law.receipt.done'),
      body: stays > 0 ? t('complianceArchive.upload.outcome.stays', { count: stays }) : t('complianceArchive.upload.outcome.staysNone'),
    };
  }, { fallback: t('complianceArchive.upload.failed') });

  return (
    <PanelFrame action={action} submitLabel={t('panels.law.proof.submit')} onSubmit={upload} submitDisabled={!ready}
      others={onBack ? [{ label: t('panels.guests.back'), onClick: onBack }] : []}
      links={portal ? <a href={portal} target="_blank" rel="noopener noreferrer" className={LINK}>{t('panels.law.receipt.portal')}<ExternalLink aria-hidden="true" className="size-4" /></a> : null}>
      <ProofFile file={file} onFile={setFile} title={t('panels.law.receipt.drop')} />
      <PanelField label={t('complianceArchive.upload.day')} needed={!validDay} error={validDay ? undefined : t('complianceArchive.upload.dayInvalid')}>
        <Input type="date" className="h-11 w-48" max={today} value={day} onChange={(event) => setDay(event.target.value)} />
      </PanelField>
      {flats.length > 0 ? (
        <details className="rounded-lg border px-3.5 py-1" data-testid="receipt-other-homes">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">{t('panels.law.receipt.others', { count: others.length })}</summary>
          <PanelChoices legend={t('complianceArchive.upload.flats.legend')} className="pb-3">
            {flats.map((flat) => (
              <ChoiceCard key={flat.id} type="checkbox" name="receipt-homes" value={flat.id} title={flat.name} checked={others.includes(flat.id)}
                disabled={!others.includes(flat.id) && covered.length >= MAX_RECEIPT_FLATS}
                onChange={(event) => setOthers(event.target.checked ? [...others, flat.id] : others.filter((id) => id !== flat.id))} />
            ))}
          </PanelChoices>
        </details>
      ) : null}
      {validDay ? (
        <ReceiptCoverageSummary coverage={coverage} purge={purge} busy={action.busy !== null}
          goOn={mayGoOn ? { confirmed: confirmedFor === question, onConfirm: (yes) => setConfirmedFor(yes ? question : null) } : undefined} />
      ) : null}
    </PanelFrame>
  );
}
