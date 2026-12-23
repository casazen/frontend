import { useTranslation } from 'react-i18next';
import { Dropzone } from '@/components/ui/dropzone';
import { isProofFile, PROOF_ACCEPT } from '@/features/compliance/lib/proof-upload';
import { usePanel } from '../panel-context';

export function ProofFile({ file, onFile, title, optional = false }: { file: File | null; onFile: (file: File | null) => void; title?: string; optional?: boolean }) {
  const { t } = useTranslation();
  const { setDirty } = usePanel();
  const wrong = file !== null && !isProofFile(file);
  return (
    <div data-panel-needed={wrong || (!file && !optional) ? '' : undefined} className="space-y-1.5">
      <Dropzone accept={PROOF_ACCEPT} multiple={false} needed={!file && !optional} inputTestId="panel-proof-file"
        onFiles={([chosen]) => { onFile(chosen ?? null); setDirty(true); }}
        title={file ? t('complianceArchive.upload.fileChosen', { name: file.name }) : title ?? t('complianceArchive.upload.fileDrop')}
        buttonLabel={t(file ? 'complianceArchive.upload.fileChooseAnother' : 'complianceArchive.upload.fileChoose')} hint={t('complianceArchive.upload.fileHint')} />
      {wrong ? <p role="alert" className="text-sm text-danger-foreground">{t('complianceArchive.upload.fileInvalid')}</p> : null}
    </div>
  );
}
