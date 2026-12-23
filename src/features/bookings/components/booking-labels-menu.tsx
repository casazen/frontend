import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useAssignBookingLabels, useBookingLabels, useLabelsOfBooking } from '@/queries/use-booking-labels';
import { BookingLabelChip } from './booking-label-chip';

export function BookingLabelsRow({ bookingId, canWrite }: { bookingId: string; canWrite: boolean }) {
  const { flags } = useFeatureFlags();
  return flags.bookingLabels ? <LabelsRow bookingId={bookingId} canWrite={canWrite} /> : null;
}

function LabelsRow({ bookingId, canWrite }: { bookingId: string; canWrite: boolean }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const assigned = useLabelsOfBooking(bookingId);
  const all = useBookingLabels(canWrite);
  const assign = useAssignBookingLabels(bookingId);
  const chosen = assigned.data ?? [];
  if (!canWrite && chosen.length === 0) return null;

  const toggle = (id: string, on: boolean) => {
    const ids = chosen.map((label) => label.id).filter((labelId) => labelId !== id);
    assign.mutate(on ? [...ids, id] : ids, { onError: (error) => toast.error(getProblemMessage(error, t) ?? t('bookingLabels.assignError')) });
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="booking-labels">
      {chosen.map((label) => <BookingLabelChip key={label.id} label={label} />)}
      {canWrite && assigned.isSuccess && (
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" data-testid="booking-labels-open">
              <Tag aria-hidden="true" />{t('bookingLabels.title')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-2">
            {all.isError ? (
              <p role="alert" className="p-2 text-sm text-destructive">{t('bookingLabels.loadError')}</p>
            ) : (all.data?.length ?? 0) === 0 ? (
              <p className="p-2 text-sm text-muted-foreground">{t('bookingLabels.none')}</p>
            ) : (
              <ul aria-label={t('bookingLabels.title')}>
                {all.data?.map((label) => (
                  <li key={label.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted">
                      <Checkbox checked={chosen.some((item) => item.id === label.id)} disabled={assign.isPending} onCheckedChange={(checked) => toggle(label.id, checked === true)} data-testid={`booking-label-${label.id}`} />
                      <BookingLabelChip label={label} />
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {isOrgBillingAdmin(contexts) && (
              <Link to={`${SETTINGS_ROOT}/bookings/labels`} className="flex min-h-11 items-center px-2 text-sm font-medium text-primary-text hover:underline">
                {t('bookingLabels.manage')}
              </Link>
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
