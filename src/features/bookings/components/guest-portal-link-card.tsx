import { Ban, Check, Copy, ExternalLink, Mail, RefreshCw } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useGuestPortalLink } from '../lib/use-guest-portal-link';

export function GuestPortalLinkCard({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const { link, change, copy, copyStatus, confirmation, setConfirmation, confirm } = useGuestPortalLink(bookingId);
  const url = link.data?.url;
  const address = url ? new URL(url, window.location.origin).href : null;
  const busy = change.isPending;
  return (
    <InfoCard divided title={t('guestPortal.host.linkTitle')} data-testid="booking-portal-link">
      {link.isPending && (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('guestPortal.host.loading')}</span>
          <Skeleton className="h-4 w-2/3" aria-hidden="true" />
          <Skeleton className="h-10 w-full" aria-hidden="true" />
        </div>
      )}
      {(link.isError || (link.data && !link.data.eligible)) && <NoticeBar tone="warning">{t('guestPortal.host.unavailable')}</NoticeBar>}
      {link.data?.eligible && (
        <>
          <p className="text-[0.8125rem]">{t('guestPortal.host.accessDescription')}</p>
          {address ? (
            <>
              <Input readOnly value={address} aria-label={t('guestPortal.host.linkTitle')} className="font-mono text-[0.8125rem]" onFocus={(event) => event.target.select()} />
              <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-2">
                <Button size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => void copy(address)}>
                  {copyStatus === 'copied' ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}{t('guestPortal.host.copy')}
                </Button>
                <Button asChild size="sm" variant="outline" className="pointer-coarse:min-h-11">
                  <a href={address} rel="noreferrer" target="_blank"><ExternalLink aria-hidden="true" className="size-4" />{t('guestPortal.host.preview')}</a>
                </Button>
                <Button size="sm" variant="outline" className="pointer-coarse:min-h-11" disabled={busy} onClick={() => change.mutate('resend')}>
                  <Mail aria-hidden="true" className="size-4" />{t('guestPortal.host.resend')}
                </Button>
                <div className="contents md:ms-auto md:flex md:items-center md:gap-2">
                  <Button size="sm" variant="ghost" className="pointer-coarse:min-h-11 max-md:border max-md:border-[var(--stone-400)]" disabled={busy} aria-expanded={confirmation === 'rotate'} onClick={() => setConfirmation('rotate')}>
                    <RefreshCw aria-hidden="true" className="size-4" />{t('guestPortal.host.rotate')}
                  </Button>
                  <Button size="sm" variant="danger-outline" className="pointer-coarse:min-h-11" disabled={busy} aria-expanded={confirmation === 'revoke'} onClick={() => setConfirmation('revoke')}>
                    <Ban aria-hidden="true" className="size-4" />{t('guestPortal.host.revoke')}
                  </Button>
                </div>
              </div>
              {confirmation && (
                <NoticeBar tone="warning" actions={(
                  <>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>{t('guestPortal.host.cancel')}</Button>
                    <Button size="sm" variant={confirmation === 'revoke' ? 'destructive' : 'ink'} loading={busy} onClick={confirm}>
                      {t(confirmation === 'revoke' ? 'guestPortal.host.confirmRevoke' : 'guestPortal.host.confirm')}
                    </Button>
                  </>
                )}>
                  <Trans i18nKey={confirmation === 'revoke' ? 'guestPortal.host.revokeWarning' : 'guestPortal.host.rotateWarning'} components={{ b: <b className="font-semibold" /> }} />
                </NoticeBar>
              )}
            </>
          ) : (
            <Button size="sm" className="w-fit pointer-coarse:min-h-11" loading={busy} onClick={() => change.mutate('issue')}>{t('guestPortal.host.generate')}</Button>
          )}
          {copyStatus === 'copied' && <p role="status" className="text-xs text-muted-foreground">{t('guestPortal.host.copied')}</p>}
          {copyStatus === 'failed' && <NoticeBar tone="danger">{t('guestPortal.host.copyError')}</NoticeBar>}
          {change.isSuccess && change.variables === 'resend' && <p role="status" className="text-xs text-muted-foreground">{t('guestPortal.host.resent')}</p>}
        </>
      )}
      {change.isError && <NoticeBar tone="danger">{t('guestPortal.host.changeError')}</NoticeBar>}
    </InfoCard>
  );
}
