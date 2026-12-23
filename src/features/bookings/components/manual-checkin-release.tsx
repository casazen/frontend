import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { Link } from 'react-router-dom';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import { checkInWizardPath } from '../lib/stay-actions';
import { Copy, Eye, EyeOff, IdCard, Pencil } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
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
  const codeReady = Boolean(unlocked) || arrivalCodeAvailable;

  async function copy(code: string) {
    try {
      await copyTextToClipboard(code);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  return (
    <InfoCard divided title={t('checkInFollowUp.title')} data-testid="booking-manual-checkin">
      {!unlocked && session.data?.identityAction === 'operator' && (
        <>
          <p className="text-sm">{t('checkInFollowUp.review')}</p>
          {workbench && <div><OpenVerification bookingId={bookingId} /></div>}
        </>
      )}
      {!unlocked && session.data?.identityAction !== 'operator' && (
        <>
          <p className="text-[0.8125rem]">{t('checkInFollowUp.instructions')}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to={checkInWizardPath(bookingId, true)}><Pencil aria-hidden="true" className="size-4" />{t('checkInFollowUp.edit')}</Link>
            </Button>
            {workbench && <OpenVerification bookingId={bookingId} />}
          </div>
          {wizard.isPending && <p role="status" className="text-sm text-muted-foreground">{t('checkin.sessionLoading')}</p>}
          {wizard.isError && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.error')}</p>}
          {wizard.data && !issue && (
            <>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-(--ink-700)" checked={verified} onChange={event => setVerified(event.target.checked)} />
                {t('checkInFollowUp.confirm')}
              </label>
              <div>
                <Button size="sm" variant="ink" disabled={!verified || !Array.isArray(wizard.data.issues) || release.isPending}
                  loading={release.isPending} onClick={() => release.mutate()}>
                  {t(arrivalCodeAvailable ? 'checkInFollowUp.confirmIdentity' : 'checkInFollowUp.release')}
                </Button>
              </div>
            </>
          )}
          {release.isError && <NoticeBar tone="danger">{t(errorKey)}</NoticeBar>}
        </>
      )}
      {codeReady && (
        <div className="space-y-2.5 rounded-md border bg-[var(--stone-50)] px-3 py-2.5">
          <p role="status" className="text-[0.8125rem]">{t(arrivalCodeAvailable ? 'checkInFollowUp.arrivalCodeAvailable' : 'checkInFollowUp.released')}</p>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('checkInFollowUp.codeLabel')}</span>
            {code
              ? <span className="break-all font-mono text-lg font-semibold tracking-wider">{code}</span>
              : <span aria-hidden="true" className="font-mono text-lg tracking-[0.5em]">••••••</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {code ? (
              <Button size="sm" variant="outline" onClick={() => { lookup.reset(); setCopyStatus(null); }}><EyeOff aria-hidden="true" className="size-4" />{t('checkInFollowUp.hideCode')}</Button>
            ) : (
              <Button size="sm" variant="outline" loading={lookup.isPending} disabled={lookup.isPending} onClick={() => lookup.mutate()}>
                <Eye aria-hidden="true" className="size-4" />{t('checkInFollowUp.showCode')}
              </Button>
            )}
            {code && <Button size="sm" variant="outline" onClick={() => void copy(code)}><Copy aria-hidden="true" className="size-4" />{t('checkInFollowUp.copyCode')}</Button>}
          </div>
          {copyStatus === 'copied' && <p role="status" className="text-sm">{t('checkInFollowUp.codeCopied')}</p>}
          {copyStatus === 'failed' && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.copyFailed')}</p>}
          {lookup.isError && <p role="alert" className="text-sm text-destructive">{t('checkInFollowUp.codeUnavailable')}</p>}
        </div>
      )}
      {!codeReady && session.data?.identityAction !== 'operator' && <p className="text-xs text-muted-foreground">{t('checkInFollowUp.after')}</p>}
    </InfoCard>
  );
}

function OpenVerification({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild size="sm" variant="outline">
      <Link to={`/app/short-rent/verifications?booking=${encodeURIComponent(bookingId)}`}><IdCard aria-hidden="true" className="size-4" />{t('checkInFollowUp.openVerification')}</Link>
    </Button>
  );
}
