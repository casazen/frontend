import { useTranslation } from 'react-i18next';
import { BookingCard } from '@/features/public-booking/booking/booking-card';

export function BookingAside() {
  const { t } = useTranslation();

  return (
    <aside
      id="booking-widget"
      aria-label={t('propertyBooking.aside')}
      className="pp-aside"
    >
      <BookingCard variant="property" />
    </aside>
  );
}
