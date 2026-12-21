import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import { saveBlobAs } from '@/lib/file-download';

export function useBookingSummaryPdf(bookingId: string, bookingCode: string | undefined) {
  const { t, i18n } = useTranslation();
  return useMutation({
    mutationFn: () => bookingWorkspaceApi.summaryPdf(bookingId, i18n.language.startsWith('en') ? 'en' : 'it'),
    onSuccess: (blob) => saveBlobAs(blob, `${t('bookingWorkspace.pdfFileName')}-${bookingCode ?? bookingId}.pdf`),
    onError: () => toast.error(t('bookingWorkspace.pdfError')),
  });
}
