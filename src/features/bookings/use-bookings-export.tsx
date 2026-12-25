import { Download } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { bookingsApi } from '@/api/bookings.api';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Button } from '@/components/ui/button';
import { contentDispositionFileName } from '@/features/document-archive/document-file';
import { getProblemCode } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';
import type { BookingExportParams } from '@/types';

/** The file with every booking the filters find, and the words for the page while it is prepared or when it cannot be made. */
export function useBookingsExport(params: BookingExportParams) {
  const { t, i18n } = useTranslation();
  const file = useMutation({
    mutationFn: (asked: BookingExportParams) => bookingsApi.export(asked, i18n.language),
    onSuccess: ({ blob, contentDisposition }) => {
      saveBlobAs(blob, contentDispositionFileName(contentDisposition) ?? `prenotazioni-${todayInRome()}.csv`);
      toast.success(t('booking.list.export.done'));
    },
  });
  const run = () => {
    if (!file.isPending) file.mutate(params);
  };
  // A refusal is about the filters it was asked with: once they change it says nothing any more.
  const refused = file.isError && JSON.stringify(file.variables) === JSON.stringify(params);
  const tooMany = refused && isAxiosError(file.error) && getProblemCode(file.error.response?.data) === 'csv_too_many_rows';
  const notice = file.isPending ? (
    <NoticeBar tone="info" icon={Download}>{t('booking.list.export.preparing')}</NoticeBar>
  ) : tooMany ? (
    <NoticeBar tone="warning">
      <strong className="font-semibold">{t('booking.list.export.tooManyTitle')}</strong>
      <span className="block">{t('booking.list.export.tooMany')}</span>
    </NoticeBar>
  ) : refused ? (
    <NoticeBar tone="danger" actions={<Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={run}>{t('booking.list.export.retry')}</Button>}>
      {t('booking.list.export.failed')}
    </NoticeBar>
  ) : null;
  return { run, notice: notice && <div className="pb-4" data-testid="bookings-export-notice">{notice}</div> };
}
