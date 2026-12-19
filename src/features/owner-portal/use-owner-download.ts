import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';

export function useOwnerDownload() {
  const { t } = useTranslation();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const download = useCallback(
    async (key: string, read: () => Promise<Blob>, fileName: string): Promise<boolean> => {
      setBusyKey(key);
      try {
        saveBlobAs(await read(), fileName);
        return true;
      } catch (error) {
        toast.error(getProblemMessage(error, t) ?? t('ownerPortal.documents.downloadFailed'));
        return false;
      } finally {
        setBusyKey(null);
      }
    },
    [t],
  );

  return { download, busyKey };
}
