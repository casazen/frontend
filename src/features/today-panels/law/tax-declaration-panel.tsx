import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { complianceArchiveApi } from '@/api/compliance-archive.api';
import { touristTaxSummaryApi, touristTaxSummaryCsvFileName } from '@/api/tourist-tax-summary.api';
import { formatPeriod } from '@/features/compliance/lib/archive-model';
import { monthOf } from '@/features/todo/lib/todo-model';
import { saveBlobAs } from '@/lib/file-download';
import { formatMoney } from '@/lib/money-format';
import { useMunicipalityRate } from '@/queries/use-checkin-wizard';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelFacts, PanelNote } from '../panel-parts';
import { ProofFile } from './proof-file';

function monthPeriod(month: string) {
  const [year, number] = month.split('-').map(Number);
  return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, '0')}` };
}

const sameComune = (left: string, right: string) => left.trim().toLocaleLowerCase('it') === right.trim().toLocaleLowerCase('it');

export default function TaxDeclarationPanel() {
  const { t, i18n } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const [file, setFile] = useState<File | null>(null);
  const propertyId = item.propertyId ?? '';
  const month = monthOf(item.row.source?.activity?.entityType ?? '') ?? '';
  const period = monthPeriod(month);
  const summary = useQuery({ queryKey: ['today-panels', 'tourist-tax', month], queryFn: () => touristTaxSummaryApi.getSummary(period), retry: false });
  const city = useMunicipalityRate(propertyId).data?.city;
  const comune = city ? summary.data?.comuni.find((entry) => sameComune(entry.comune, city)) : undefined;

  const upload = () => void action.run(async () => {
    if (!file) return;
    await complianceArchiveApi.uploadProof({ propertyId, kind: 'TouristTaxDeclaration', day: period.from, file });
    return { title: t('panels.law.declaration.done', { month: formatPeriod(month, i18n.language) }), body: item.row.property?.name };
  }, { fallback: t('complianceArchive.upload.failed') });
  const download = () => void action.run(async () => saveBlobAs(await touristTaxSummaryApi.downloadCsv(period), touristTaxSummaryCsvFileName(period)), { key: 'download' });

  return (
    <PanelFrame action={action} submitLabel={t('panels.law.proof.submit')} onSubmit={upload} others={[{ label: t('panels.law.declaration.download'), onClick: download, key: 'download' }]}>
      {comune && summary.data ? (
        <PanelAmount hint={t('panels.law.declaration.of', { comune: comune.comune, count: comune.stays })}>{formatMoney(comune.owed, summary.data.currency, i18n.language, t)}</PanelAmount>
      ) : summary.isPending ? null : <PanelNote>{t('panels.law.declaration.noAmount')}</PanelNote>}
      <PanelFacts facts={[{ label: t('panels.law.proof.home'), value: item.row.property?.name }, { label: t('complianceArchive.upload.month'), value: formatPeriod(month, i18n.language) }]} />
      {comune && comune.staysWithoutAmount > 0 ? <PanelNote tone="warn">{t('panels.law.declaration.withoutAmount', { count: comune.staysWithoutAmount })}</PanelNote> : null}
      <ProofFile file={file} onFile={setFile} title={t('panels.law.declaration.drop')} />
    </PanelFrame>
  );
}
