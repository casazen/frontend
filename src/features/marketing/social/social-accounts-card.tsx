import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link2, RefreshCw, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import { marketingSocialApi, socialStatusQueryKey, type SocialStatus } from '@/api/marketing-social.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { ChannelLogo } from '../channel-logos';
import { marketingErrorText } from '../marketing-error';
import { announceMetaChange, META_SOCIAL_PAGE_PATH } from '../meta/meta-callback';
import { useSocialConnect, useSocialStatus } from './use-social-connection';

export interface SocialAccountsCardProps {
  variant?: 'full' | 'compact';
  className?: string;
}

function warningOf(status: SocialStatus): string | null {
  if (status.lastError === 'meta_deauthorized') return 'marketingMeta.card.deauthorized';
  if (status.reconnectRequired) return 'marketingMeta.card.reconnectText';
  if (status.lastError === 'meta_token_expiring') return 'marketingMeta.card.expiring';
  return null;
}

export function SocialAccountsCard({ variant = 'full', className }: SocialAccountsCardProps) {
  const { t } = useTranslation();
  const status = useSocialStatus();
  const { start, mutation: connect } = useSocialConnect();
  const [confirming, setConfirming] = useState(false);
  const { flags } = useFeatureFlags();
  const data = status.data;

  if (status.isError) return <Alert variant="danger">{marketingErrorText(status.error, t)}</Alert>;
  if (!data) return null;
  if (!data.configured)
    return variant === 'full' ? (
      <Alert variant="info" data-testid="social-accounts-unavailable">
        {t('marketingMeta.card.notConfigured')}
      </Alert>
    ) : null;

  const meta = (data.connectMode ?? 'popup') === 'redirect';
  const page = data.accounts.find((account) => account.platform === 'facebook');
  const instagram = data.accounts.find((account) => account.platform === 'instagram');
  const warning = warningOf(data);
  // Without the social page the compact card keeps the disconnect itself: «Scollega Meta» is always reachable.
  const compact = variant === 'compact' && flags.marketingSocialHub;
  const connected = data.connected || data.reconnectRequired;

  return (
    <section
      className={cn('space-y-3 rounded-xl p-4 ring-1 ring-inset ring-border', compact && 'bg-muted/40 p-3', className)}
      aria-label={t('marketingMeta.card.title')}
      data-testid={`social-accounts-card-${variant}`}
    >
      {compact ? null : (
        <div className="space-y-1">
          <h2 className="text-base font-semibold">{t('marketingMeta.card.title')}</h2>
          <p className="text-sm text-foreground/75">{t('marketingMeta.card.intro')}</p>
        </div>
      )}

      {warning ? (
        <Alert
          variant="warning"
          title={data.reconnectRequired ? t('marketingMeta.card.reconnectTitle') : undefined}
          data-testid="social-reconnect-banner"
          action={
            data.canManage ? (
              <Button type="button" size="sm" variant="outline" onClick={() => start(data.connectMode)} loading={connect.isPending}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {t('marketingMeta.card.reconnect')}
              </Button>
            ) : undefined
          }
        >
          {t(warning)}
        </Alert>
      ) : null}

      {connected && page ? (
        <ul className="space-y-1.5 text-sm" data-testid="social-accounts-connected">
          <li className="flex items-center gap-2">
            <ChannelLogo channel="facebook" className="size-4" />
            {page.profileUrl ? (
              <a href={page.profileUrl} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">
                {t('marketingMeta.card.page', { name: page.displayName ?? '' })}
              </a>
            ) : (
              <span className="font-medium">{t('marketingMeta.card.page', { name: page.displayName ?? '' })}</span>
            )}
          </li>
          <li className="flex items-center gap-2">
            <ChannelLogo channel="instagram" className="size-4" />
            {instagram?.username ? (
              <span>{t('marketingMeta.card.instagram', { username: instagram.username })}</span>
            ) : (
              <span className="text-foreground/70">{t('marketingMeta.card.noInstagram')}</span>
            )}
          </li>
        </ul>
      ) : (
        <p className="text-sm text-foreground/75">{meta ? t('marketingMeta.card.notConnected') : t('marketingHub.studio.publish.connectText')}</p>
      )}

      {compact ? (
        <p className="text-sm">
          <span className="text-foreground/70">{connected ? t('marketingMeta.card.compactIntro') : null} </span>
          <Link to={META_SOCIAL_PAGE_PATH} className="text-primary-text underline-offset-2 hover:underline" data-testid="social-accounts-manage">
            {t('marketingMeta.card.manage')}
          </Link>
        </p>
      ) : data.canManage ? (
        <div className="flex flex-wrap gap-2">
          {!connected ? (
            <Button type="button" onClick={() => start(data.connectMode)} loading={connect.isPending} data-testid="social-connect">
              <Link2 aria-hidden="true" className="size-4" />
              {meta ? t('marketingMeta.card.connect') : t('marketingHub.studio.publish.connect')}
            </Button>
          ) : null}
          {connected ? (
            <Button type="button" variant="outline" onClick={() => setConfirming(true)} data-testid="social-disconnect">
              <Unlink aria-hidden="true" className="size-4" />
              {t('marketingMeta.card.disconnect')}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-foreground/70">{t('marketingMeta.card.ownerOnly')}</p>
      )}
      {connected && !compact ? <p className="text-xs text-foreground/65">{t('marketingMeta.card.connectedBy')}</p> : null}
      {connect.isError ? <Alert variant="danger">{marketingErrorText(connect.error, t)}</Alert> : null}

      {compact ? null : <DisconnectDialog open={confirming} onOpenChange={setConfirming} scheduled={data.scheduledPosts ?? 0} />}
    </section>
  );
}

function DisconnectDialog({ open, onOpenChange, scheduled }: { open: boolean; onOpenChange: (open: boolean) => void; scheduled: number }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const disconnect = useMutation({
    mutationFn: marketingSocialApi.disconnect,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: socialStatusQueryKey });
      announceMetaChange();
      toast.success(t('marketingMeta.card.disconnected'));
      onOpenChange(false);
    },
  });
  const change = (value: boolean) => {
    if (!value && disconnect.isPending) return;
    if (!value) disconnect.reset();
    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent data-testid="social-disconnect-dialog">
        <DialogHeader>
          <DialogTitle>{t('marketingMeta.card.disconnectTitle')}</DialogTitle>
          <DialogDescription>{t('marketingMeta.card.disconnectText')}</DialogDescription>
        </DialogHeader>
        {scheduled > 0 ? (
          <Alert variant="warning" data-testid="social-disconnect-scheduled">
            {t('marketingMeta.card.disconnectScheduled', { count: scheduled })}
          </Alert>
        ) : null}
        {disconnect.isError ? <Alert variant="danger">{marketingErrorText(disconnect.error, t)}</Alert> : null}
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={() => change(false)} disabled={disconnect.isPending}>
            {t('marketingMeta.card.cancel')}
          </Button>
          <Button type="button" variant="destructive" loading={disconnect.isPending} onClick={() => disconnect.mutate()} data-testid="social-disconnect-confirm">
            {t('marketingMeta.card.disconnectConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
