import { useTranslation } from 'react-i18next';
import { BookingCard } from '@/features/public-booking/booking/booking-card';

export function BookingAside() {
  const { t } = useTranslation();

  return (
    <aside
      id="booking-widget"
      aria-label={t('propertyBooking.aside')}
      className="min-w-0 scroll-mt-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]"
    >
      <BookingCard variant="property" />
    </aside>
  );
}
