import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Loader2 } from 'lucide-react';
import type { IdentityEvidenceItem } from '@/types/verification.types';
import { useIdentityEvidencePicture } from '@/queries/verification';
import { cn } from '@/lib/utils';
import { evidenceLabelKey, isPdf } from './workbench-model';

// The address of the picture lives only as long as the element that shows it: a guest's face is never left behind in a URL.
function useBlobAddress<T extends HTMLImageElement | HTMLAnchorElement>(blob: Blob | undefined) {
  const element = useRef<T>(null);
  useEffect(() => {
    if (!blob || !element.current) return;
    const url = URL.createObjectURL(blob);
    if (element.current instanceof HTMLImageElement) element.current.src = url;
    else element.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return element;
}

function PictureOf({ blob, label, pdf, fit }: { blob: Blob; label: string; pdf: boolean; fit: 'contain' | 'cover' }) {
  const { t } = useTranslation();
  const image = useBlobAddress<HTMLImageElement>(pdf ? undefined : blob);
  const link = useBlobAddress<HTMLAnchorElement>(pdf ? blob : undefined);
  return pdf ? (
    <a ref={link} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 p-3 text-sm font-medium text-primary-text underline">
      <FileText aria-hidden="true" className="size-6" />
      {t('verification.workbench.openPdf')}
    </a>
  ) : (
    <img ref={image} alt={label} className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain')} />
  );
}

export function EvidenceImage({
  bookingId,
  item,
  className,
  fit = 'contain',
}: {
  bookingId: string;
  item: IdentityEvidenceItem;
  className?: string;
  fit?: 'contain' | 'cover';
}) {
  const { t } = useTranslation();
  const picture = useIdentityEvidencePicture(bookingId, item.id);

  return (
    <div
      className={cn('flex items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted', className)}
      data-testid="workbench-evidence"
      data-kind={item.kind}
    >
      {picture.data ? (
        <PictureOf blob={picture.data} label={t(evidenceLabelKey(item.kind))} pdf={isPdf(item)} fit={fit} />
      ) : picture.isError ? (
        <p className="p-3 text-center text-sm text-muted-foreground">{t('verification.review.pictureFailed')}</p>
      ) : (
        <Loader2 aria-label={t('verification.review.loading')} className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" />
      )}
    </div>
  );
}
