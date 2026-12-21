import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function BookingFlowError({ retry }: { retry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 text-sm text-destructive">
      {t('bookingFlow.loadError')}
      <Button type="button" className="min-h-11" variant="link" onClick={retry}>{t('shared.errorState.retry')}</Button>
    </div>
  );
}
