import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { PropertyDocumentDto, PropertyDocumentType } from '@/types';
import { cn, formatDateTime } from '@/lib/utils';
import { getPropertyDocumentTypeLabel } from '@/lib/i18n-labels';
import { latestApeDocument } from '@/lib/ape-documents';
import { Download, FileImage, FileText, FolderOpen, Loader2, Trash2, type LucideIcon } from 'lucide-react';
import { DocumentUploadDialog } from './document-upload-dialog';
import { ApeIdentificationForm } from './ape-identification-form';
import { useDeletePropertyDocument, useDownloadPropertyDocument } from '@/queries/use-properties';

const IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'webp', 'heic'];
const isImageFile = (fileType: string) => IMAGE_TYPES.includes(fileType.replace(/^\./, '').toLowerCase());
const fileTone = (fileType: string) =>
  isImageFile(fileType) ? 'bg-info-soft text-info-foreground' : fileType.replace(/^\./, '').toLowerCase() === 'pdf' ? 'bg-danger-soft text-danger-foreground' : 'bg-primary-soft text-primary-text';

interface PropertyDocumentsSectionProps {
  propertyId: string;
  documents: PropertyDocumentDto[];
  defaultUploadType?: PropertyDocumentType;
  country?: string | null;
  plain?: boolean;
  icon?: LucideIcon;
}

export function PropertyDocumentsSection({ propertyId, documents, defaultUploadType, country, plain = false, icon }: PropertyDocumentsSectionProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const deleteMutation = useDeletePropertyDocument();
  const downloadMutation = useDownloadPropertyDocument();
  const latestApe = latestApeDocument(documents);

  const upload = <DocumentUploadDialog propertyId={propertyId} defaultDocumentType={defaultUploadType} country={country} />;
  const content =
    documents.length === 0 ? (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-background px-4 py-4 text-sm text-foreground/75">
        <span aria-hidden="true" className="cz-icon-tile rounded-full bg-primary-soft text-primary-text [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]">
          <FolderOpen strokeWidth={1.75} />
        </span>
        <p className="min-w-0">{t('property.documents.empty')}</p>
      </div>
    ) : (
      <ul className={icon ? 'divide-y divide-border' : 'space-y-2'}>
        {documents.map((doc) => {
          const downloading = downloadMutation.isPending && downloadMutation.variables?.docId === doc.id;
          return (
            <li key={doc.id} className={cn('flex items-center justify-between gap-3', icon ? 'py-2.5 first:pt-0 last:pb-0' : 'rounded-lg border p-3')}>
              <div className="flex items-center gap-3 min-w-0">
                <span aria-hidden="true" className={cn('cz-icon-tile rounded-lg [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]', fileTone(doc.fileType))}>
                  {isImageFile(doc.fileType) ? <FileImage strokeWidth={1.75} /> : <FileText strokeWidth={1.75} />}
                </span>
                <div className="min-w-0">
                  <p className="font-medium truncate">{doc.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.documentType ? `${getPropertyDocumentTypeLabel(doc.documentType, t)} · ` : ''}
                    {doc.fileType.toUpperCase()} · {formatDateTime(doc.uploadedAt)}
                  </p>
                  {doc.documentType === 'Ape' && (
                    <ApeIdentificationForm propertyId={propertyId} document={doc} autoRead={doc.id === latestApe?.id} />
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={downloading}
                  aria-busy={downloading}
                  onClick={() => downloadMutation.mutate({ propertyId, docId: doc.id, fileName: doc.fileName })}
                >
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span className="sr-only">{downloading ? t('property.documents.downloading') : t('property.documents.download')}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate({ propertyId, docId: doc.id })}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                  <span className="sr-only">{t('property.documents.delete')}</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    );

  if (icon) {
    return (
      <InfoCard icon={icon} title={t('property.documents.title')} aside={upload} data-testid="property-documents-card">
        {content}
      </InfoCard>
    );
  }

  if (plain) {
    return (
      <section aria-labelledby={titleId} className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
            {t('property.documents.title')}
          </h2>
          {upload}
        </div>
        {content}
      </section>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>{t('property.documents.title')}</CardTitle>
        {upload}
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  );
}
