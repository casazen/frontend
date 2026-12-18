import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Booking } from '@/types';
import { useFiscalDocumentsOn } from '../lib/fiscal-documents-on';
import { BookingFiscalDocumentCard } from './booking-fiscal-document-card';
import { BookingInvoiceDataSection } from './booking-invoice-data-section';

export function BookingFiscalDocuments({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const documentsOn = useFiscalDocumentsOn();
  const [editingRecipient, setEditingRecipient] = useState(false);
  const guestName = `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback');
  const recipient = (
    <BookingInvoiceDataSection
      bookingId={booking.id}
      variant={documentsOn ? 'panel' : 'card'}
      editing={editingRecipient}
      onEditingChange={setEditingRecipient}
    />
  );
  if (!documentsOn) return recipient;
  return (
    <BookingFiscalDocumentCard
      key={booking.id}
      bookingId={booking.id}
      bookingLabel={guestName}
      onEditRecipient={() => setEditingRecipient(true)}
      aside={recipient}
    />
  );
}
