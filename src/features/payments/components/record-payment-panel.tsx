import { useTranslation } from 'react-i18next';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { RecordPaymentBody } from './record-payment-body';

/** «Registra un incasso» over Incassi: a panel at the right, the whole screen on a phone; the list stays behind with its filters. */
export function RecordPaymentPanel({ bookingId, canCreateBooking, onClose }: { bookingId: string | null; canCreateBooking: boolean; onClose: (recorded: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(false); }}>
      <SheetContent side="right" className="w-full max-w-none overflow-y-auto p-4 sm:max-w-xl sm:p-6" data-testid="record-payment-panel">
        <SheetHeader className="p-0 pe-10 text-start">
          <SheetTitle>{t('payment.create.title')}</SheetTitle>
          <SheetDescription>{t('payment.create.description')}</SheetDescription>
        </SheetHeader>
        <RecordPaymentBody wantedBookingId={bookingId} canCreateBooking={canCreateBooking} onRecorded={() => onClose(true)} onCancel={() => onClose(false)} />
      </SheetContent>
    </Sheet>
  );
}
