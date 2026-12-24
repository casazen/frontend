import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { complianceArchiveApi } from '@/api/compliance-archive.api';
import { formatPeriod } from '@/features/compliance/lib/archive-model';
import { monthOf } from '@/features/todo/lib/todo-model';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts } from '../panel-parts';
import { ProofFile } from './proof-file';

export default function IstatProofPanel() {
  const { t, i18n } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const [file, setFile] = useState<File | null>(null);
  const month = monthOf(item.row.source?.activity?.entityType ?? '') ?? '';
  const period = formatPeriod(month, i18n.language);

  const upload = () => void action.run(async () => {
    if (!file) return;
    await complianceArchiveApi.uploadProof({ propertyId: item.propertyId ?? '', kind: 'IstatProof', day: `${month}-01`, file });
    return { title: t('panels.law.istat.done', { month: period }), body: item.row.property?.name };
  }, { fallback: t('complianceArchive.upload.failed') });

  return (
    <PanelFrame action={action} submitLabel={t('panels.law.proof.submit')} onSubmit={upload}>
      <PanelFacts facts={[{ label: t('panels.law.proof.home'), value: item.row.property?.name }, { label: t('complianceArchive.upload.month'), value: period }]} />
      <ProofFile file={file} onFile={setFile} />
    </PanelFrame>
  );
}
