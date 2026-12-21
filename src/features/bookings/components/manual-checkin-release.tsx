import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { Link } from 'react-router-dom';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import { checkInWizardPath } from '../lib/stay-actions';
import { LockKeyhole } from 'lucide-react';
import { accessCodeApi } from '@/api/access-code.api';
import { bookingsApi } from '@/api/bookings.api';
import { Button } from '@/components/ui/button';
import { copyTextToClipboard } from '@/lib/utils';
import { COMPLIANCE_KEY } from '@/features/compliance/use-compliance';
import { INTERNAL_ACTIVITIES_KEY } from '@/lib/query-client';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { isFeatureEnabled } from '@/config/feature-flags';

export function ManualCheckInRelease({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const session = useBookingCheckInSession(bookingId);
  const { flags } = useFeatureFlags();
  const workbench = isFeatureEnabled(flags, 'identityOperatorWorkbench');
  const wizard = useCheckInWizardState(bookingId, !session.data?.manualReleaseAt);
  const issue = wizard.data?.issues?.find(item => item.blocking || item.code === 'guest_field_required' || item.code === 'guests_count_mismatch');
  const [verified, setVerified] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const release = useMutation({
    mutationFn: () => bookingsApi.confirmManualCheckIn(bookingId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ predicate: query => query.queryKey.includes(bookingId) });
      void queryClient.invalidateQueries({ queryKey: [COMPLIANCE_KEY, 'summary'] });
      void queryClient.invalidateQueries({ queryKey: [INTERNAL_ACTIVITIES_KEY] });
    },
  });
  const lookup = useMutation({ mutationFn: () => accessCodeApi.getForBooking(bookingId), gcTime: 0 });
  const code = lookup.data?.code;

  const reason = isAxiosError(release.error) ? release.error.response?.data?.code : undefined;
  const errorKey = reason === 'guest_data' ? 'checkInFollowUp.missing'
    : reason === 'review' ? 'checkInFollowUp.review'
      : reason === 'hold' ? 'checkInFollowUp.accessHold'
        : reason === 'no_code' ? 'checkInFollowUp.noPropertyCode'
          : 'checkInFollowUp.error';
  const unlocked = session.data?.manualReleaseAt || release.isSuccess;
  const arrivalCodeAvailable = session.data?.arrivalCodeAvailable === true;

  async function copy(code: string) {
    try {
      await copyTextToClipboard(code);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  return (
    <section className="flex gap-4 rounded-2xl border border-primary/20 bg-card p-5 shadow-sm">
      <LockKeyhole aria-hidden="true" className="size-10 shrink-0 rounded-lg bg-primary/10 p-2.5 text-primary" />
      <div className="min-w-0 space-y-3">
        <h3 className="font-semibold">{t('checkInFollowUp.title')}</h3>
        {(unlocked || arrivalCodeAvailable) && (
          <div className="space-y-3">
            <p role="status" className="text-sm">{t(arrivalCodeAvailable ? 'checkInFollowUp.arrivalCodeAvailable' : 'checkInFollowUp.released')}</p>
            {code ? (
              <>
                <p className="break-all font-mono text-lg font-semibold tracking-wider">{code}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void copy(code)}>{t('checkInFollowUp.copyCode')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => { lookup.reset(); setCopyStatus(null); }}>{t('checkInFollowUp.hideCode')}</Button>
                </div>
                {copyStatus === 'copied' && <p role="status" className="text-sm">{t('checkInFollowUp.codeCopied')}</p>}
                {copyStatus === 'failed' && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.copyFailed')}</p>}
              </>
            ) : (
              <Button size="sm" variant="outline" loading={lookup.isPending} disabled={lookup.isPending} onClick={() => lookup.mutate()}>
                {t('checkInFollowUp.showCode')}
              </Button>
            )}
            {lookup.isError && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.codeUnavailable')}</p>}
          </div>
        )}
        {!unlocked && session.data?.identityAction === 'operator' && (
          <div className="space-y-2">
            <p className="text-sm">{t('checkInFollowUp.review')}</p>
            {workbench && (
              <Button asChild size="sm" variant="outline">
                <Link to={`/app/short-rent/verifications?booking=${encodeURIComponent(bookingId)}`}>{t('checkInFollowUp.openVerification')}</Link>
              </Button>
            )}
          </div>
        )}
        {!unlocked && session.data?.identityAction !== 'operator' && (
          <div className="space-y-3">
            {wizard.isPending && <p role="status" className="text-sm text-muted-foreground">{t('checkin.sessionLoading')}</p>}
            {wizard.isError && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.error')}</p>}
            {issue ? (
              <div className="space-y-2">
                <p className="text-sm">{t('checkInFollowUp.instructions')}</p>
                <Button asChild size="sm"><Link to={checkInWizardPath(bookingId, true)}>{t('checkInFollowUp.edit')}</Link></Button>
              </div>
            ) : wizard.data && (
              <>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={verified} onChange={event => setVerified(event.target.checked)} />
                  {t('checkInFollowUp.confirm')}
                </label>
                <Button size="sm" disabled={!verified || !Array.isArray(wizard.data.issues) || release.isPending}
                  loading={release.isPending} onClick={() => release.mutate()}>
                  {t(arrivalCodeAvailable ? 'checkInFollowUp.confirmIdentity' : 'checkInFollowUp.release')}
                </Button>
              </>
            )}
            {!arrivalCodeAvailable && <p className="text-sm text-muted-foreground">{t('checkInFollowUp.after')}</p>}
            {release.isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
