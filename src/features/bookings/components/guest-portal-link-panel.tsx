import { Check, Copy, ExternalLink, Link2, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGuestPortalLink } from '../lib/use-guest-portal-link';

/** The personal link opened on the check-in of the stay. */
export function GuestPortalLinkPanel({ bookingId, checkIn }: {
  bookingId: string;
  checkIn: { ready: boolean; reminder?: boolean; prepare?: () => Promise<unknown> };
}) {
  const { t } = useTranslation();
  const needsPreparation = !checkIn.ready;
  const { link, change, copy, copyStatus, confirmation, setConfirmation, confirm } = useGuestPortalLink(bookingId, needsPreparation ? checkIn.prepare : undefined);
  const url = link.data?.url;
  const checkInUrl = url ? new URL(url, window.location.origin) : null;
  checkInUrl?.searchParams.set('page', 'checkin');
  const shareUrl = checkInUrl?.href;
  return (
    <section id="booking-guest-checkin-link" tabIndex={-1} aria-label={t('guestPortal.host.guestLink')} className="min-w-0 space-y-3 rounded-sm outline-none">
      {link.isPending && <p role="status" className="text-sm text-muted-foreground">{t('guestPortal.host.loading')}</p>}
      {link.isError && <NoticeBar tone="warning">{t('guestPortal.host.unavailable')}</NoticeBar>}
      {link.data?.eligible && (
        <div className="flex flex-wrap gap-2">
          {(!url || needsPreparation) && (!needsPreparation || checkIn.prepare) && (
            <Button size="sm" loading={change.isPending} onClick={() => change.mutate('issue')}>
              {t(needsPreparation ? 'guestPortal.host.prepareCheckIn' : 'guestPortal.host.generate')}
            </Button>
          )}
          {shareUrl && !needsPreparation && (
            <>
              <Button size="sm" variant="outline" onClick={() => void copy(shareUrl)} data-guide-step>
                {copyStatus === 'copied' ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}{t('guestPortal.host.copy')}
              </Button>
              <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => change.mutate('resend')}>
                <Mail className="size-4" aria-hidden="true" />
                {t(checkIn.reminder ? 'checkInFollowUp.sendReminder' : 'guestPortal.host.resend')}
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={shareUrl} rel="noreferrer" target="_blank">
                  <ExternalLink aria-hidden="true" className="size-4" />{t('guestPortal.host.preview')}
                </a>
              </Button>
              <Button size="sm" variant="ghost" className="ml-auto" disabled={change.isPending} onClick={() => setConfirmation('rotate')} data-testid="checkin-generate-button">
                <Link2 aria-hidden="true" className="size-4" />{t('checkin.link.generateToCopy')}
              </Button>
            </>
          )}
        </div>
      )}
      {confirmation === 'rotate' && (
        <NoticeBar tone="warning" actions={(
          <>
            <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => setConfirmation(null)}>{t('guestPortal.host.cancel')}</Button>
            <Button size="sm" variant="ink" loading={change.isPending} onClick={confirm}>{t('checkin.link.generateToCopy')}</Button>
          </>
        )}>{t('checkin.link.replaceWarning')}</NoticeBar>
      )}
      {shareUrl && !needsPreparation && change.isSuccess && change.variables === 'rotate' && (
        <div className="space-y-2.5 rounded-md border bg-[var(--stone-50)] p-3.5">
          <p className="text-sm font-semibold">{t('checkin.link.issuedTitle')}</p>
          <Input readOnly value={shareUrl} className="font-mono text-xs" aria-label={t('checkin.link.issuedTitle')} onFocus={(event) => event.target.select()} />
          <p className="text-xs text-muted-foreground">{t('checkin.link.email.notRequested')}</p>
        </div>
      )}
      {copyStatus === 'copied' && <p role="status" className="text-sm">{t('guestPortal.host.copied')}</p>}
      {copyStatus === 'failed' && <p role="alert" className="text-sm text-destructive">{t('guestPortal.host.copyError')}</p>}
      {change.isSuccess && change.variables === 'resend' && (
        <p role="status" className="text-sm">{t(checkIn.reminder ? 'checkInFollowUp.reminderQueued' : 'guestPortal.host.resent')}</p>
      )}
      {change.isError && <NoticeBar tone="danger">{t('guestPortal.host.changeError')}</NoticeBar>}
    </section>
  );
}
