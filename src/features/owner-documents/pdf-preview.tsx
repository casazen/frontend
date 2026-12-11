import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { saveBlobAs } from '@/lib/file-download';
import { PdfPages } from './pdf-pages';

interface PreviewProps {
  title: string;
  fileName: string;
  read: () => Promise<Blob>;
}

export function OwnerPdfPreview({ title, fileName, read }: PreviewProps) {
  const { t } = useTranslation();
  const [request, setRequest] = useState<Pick<PreviewProps, 'read'> | null>(null);
  return (
    <Dialog open={request !== null} onOpenChange={(open) => setRequest(open ? { read } : null)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-11" aria-label={t('ownerDocumentDesk.previewOf', { title })}>
          <Eye aria-hidden="true" />
          {t('ownerDocumentDesk.preview')}
        </Button>
      </DialogTrigger>
      {request && (
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{t('ownerDocumentDesk.previewPdf')}</DialogDescription>
          </DialogHeader>
          <PreviewFile read={request.read} fileName={fileName} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function PreviewFile({ read, fileName }: Omit<PreviewProps, 'title'>) {
  const { t } = useTranslation();
  const [file, setFile] = useState<Blob | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    read()
      .then((blob) => {
        if (active) setFile(blob);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [read, attempt]);

  if (failed)
    return (
      <div className="space-y-2">
        <p role="alert">{t('ownerPortal.documents.downloadFailed')}</p>
        <Button
          variant="outline"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          {t('ownerDocumentDesk.retry')}
        </Button>
      </div>
    );
  if (!file) return <p role="status">{t('ownerDocumentDesk.loading')}</p>;
  return (
    <>
      <div>
        <Button onClick={() => saveBlobAs(file, fileName)}>
          <Download aria-hidden="true" />
          {t('ownerPortal.accounting.pdf.download')}
        </Button>
      </div>
      <PdfPages file={file} />
    </>
  );
}
