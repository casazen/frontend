import { CircleDashed, IdCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { cn } from '@/lib/utils';

export function GuestDocumentStatus({ onFile }: { onFile: boolean }) {
  const { t } = useTranslation();
  const Icon = onFile ? IdCard : CircleDashed;

  return (
    <span
      data-testid="guest-document-status"
      data-on-file={onFile}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset',
        STATUS_TONE_CLASSES[onFile ? 'success' : 'neutral'],
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 break-words">{t(onFile ? 'guests.detailPage.documentOnFile' : 'guests.detailPage.documentMissing')}</span>
    </span>
  );
}
