import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { Link } from 'react-router-dom';
import { issueSentence } from '@/features/checkin/wizard/lib/issue-sentence';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import { checkInWizardPath } from '../lib/stay-actions';
import { KeyRound } from 'lucide-react';
import { bookingsApi } from '@/api/bookings.api';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';

export function ManualCheckInRelease({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const wizard = useCheckInWizardState(bookingId);
  const issue = wizard.data?.issues.find(item => item.blocking || item.code === 'guest_field_required' || item.code === 'guests_count_mismatch');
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
    <InfoCard icon={KeyRound} title={t('checkInFollowUp.title')}>
      {session.data?.manualReleaseAt ? <p>{t('checkInFollowUp.released')}</p> : release.isSuccess ? <p role="status">{t('checkInFollowUp.success')}</p> : (
        <div className="space-y-3">
          {wizard.data && issue && (
            <div className="space-y-2">
              <p>{issueSentence(issue, wizard.data, t)}</p>
              <Button asChild variant="outline"><Link to={checkInWizardPath(bookingId, true)}>{t('checkInFollowUp.edit')}</Link></Button>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />
            {t('checkInFollowUp.confirm')}
          </label>
          <Button disabled={!verified || !wizard.isSuccess || !!issue || release.isPending} loading={release.isPending} onClick={() => release.mutate()}>
            {t('checkInFollowUp.release')}
          </Button>
          {release.isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
        </div>
      )}
    </InfoCard>
  );
}
