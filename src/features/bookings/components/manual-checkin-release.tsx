import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { Link } from 'react-router-dom';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import { checkInWizardPath } from '../lib/stay-actions';
import { LockKeyhole } from 'lucide-react';
import { bookingsApi } from '@/api/bookings.api';
import { Button } from '@/components/ui/button';

export function ManualCheckInRelease({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const wizard = useCheckInWizardState(bookingId);
  const issue = wizard.data?.issues?.find(item => item.blocking || item.code === 'guest_field_required' || item.code === 'guests_count_mismatch');
  const session = useBookingCheckInSession(bookingId);
  const [verified, setVerified] = useState(false);
  const release = useMutation({
    mutationFn: () => bookingsApi.confirmManualCheckIn(bookingId),
    onSuccess: () => queryClient.invalidateQueries({ predicate: query => query.queryKey.includes(bookingId) }),
  });

  const reason = isAxiosError(release.error) ? release.error.response?.data?.code : undefined;
  const errorKey = reason === 'guest_data' ? 'checkInFollowUp.missing' :
    reason === 'review' ? 'checkInFollowUp.review' : reason === 'email' ? 'checkInFollowUp.noEmail' : 'checkInFollowUp.error';

  return (
    <section className="flex gap-4 rounded-2xl border border-primary/20 bg-card p-5 shadow-sm sm:p-7">
      <LockKeyhole className="size-12 shrink-0 rounded-full bg-primary/10 p-3 text-primary" />
      <div className="space-y-3"><div className="flex flex-wrap items-center gap-3"><h3 className="text-xl font-semibold">{t('checkInFollowUp.title')}</h3>
      {issue && <span className="rounded-full bg-destructive/10 px-3 py-1 text-sm text-destructive">{t('checkInFollowUp.locked')}</span>}</div>
      {session.data?.manualReleaseAt ? <p>{t('checkInFollowUp.released')}</p> : release.isSuccess ? <p role="status">{t('checkInFollowUp.success')}</p> : (
        <div className="space-y-3">
          {wizard.data && issue && (
            <div className="space-y-2">
              <p>{t('checkInFollowUp.instructions')}</p>
              <Button asChild><Link to={checkInWizardPath(bookingId, true)}>{t('checkInFollowUp.edit')}</Link></Button>
            </div>
          )}
          {!issue && <><label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />
            {t('checkInFollowUp.confirm')}
          </label>
          <Button disabled={!verified || !Array.isArray(wizard.data?.issues) || !!issue || release.isPending} loading={release.isPending} onClick={() => release.mutate()}>
            {t('checkInFollowUp.release')}
          </Button></>}
          <p className="text-sm text-muted-foreground">{t('checkInFollowUp.after')}</p>
          {release.isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
        </div>
      )}
    </div></section>
  );
}
