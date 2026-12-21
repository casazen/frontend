import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { metaPlatform, useDirectPublishingOnly } from '../social/use-direct-publishing';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Copy, ExternalLink, Link2, RefreshCw, Send, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { GeneratedContent, MarketingCreative } from '@/api/marketing-studio.api';
import {
  marketingSocialApi,
  socialPlatforms,
  socialPostsQueryKey,
  socialPostsRootKey,
  socialStatusQueryKey,
  type SocialPost,
  type SocialPostStatus,
} from '@/api/marketing-social.api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { formatRomeDateTime, romeWallClock, romeWallTimeToUtc } from '@/lib/stay-dates';
import { marketingErrorText } from '../marketing-error';
import type { MetaReturnState } from '../meta/meta-callback';
import { FacebookAccountNote } from '../meta/facebook-account-note';
import { useSocialPublish } from '../meta/use-social-publish';
import { SocialAccountsCard } from '../social/social-accounts-card';
import { publicCopy } from '../social/public-copy';
import { useSocialConnect, useSocialStatus, warningOf } from '../social/use-social-connection';
import { issuesOf } from './channel-rules';
import { postErrorKey } from './publish-errors';

interface SocialPublishPanelProps {
  asset: GeneratedContent;
  subject: string;
  creative: MarketingCreative;
  dirty: boolean;
  // The networks ticked when the panel opens; the content's own channel when absent.
  initialPlatforms?: readonly string[];
  // The page the Facebook login comes back to; the page of the studio, open on this content, when absent.
  returnPath?: string;
}

const STATUS_VARIANT: Record<SocialPostStatus, 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  Scheduled: 'secondary',
  Publishing: 'warning',
  Published: 'success',
  PartiallyPublished: 'warning',
  Failed: 'destructive',
  Cancelled: 'outline',
};

const pad = (value: number) => String(value).padStart(2, '0');

// Hosts plan their posts on Italian time, wherever the browser is: the input shows and reads the Rome wall clock.
function romeInputValue(instant: Date): string {
  const wall = romeWallClock(instant);
  return wall ? `${wall.date}T${pad(wall.hour)}:${pad(wall.minute)}` : '';
}

function romeInputToUtc(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? romeWallTimeToUtc(match[1], match[2]) : '';
}

// The Facebook login comes back to the page the studio was opened from, with the studio open on this content.
function studioReturnPath(pathname: string, search: string, assetId: string): string {
  const params = new URLSearchParams(search);
  params.set('studio', assetId);
  return `${pathname}?${params.toString()}`;
}

export function SocialPublishPanel({ asset, subject, creative, dirty, initialPlatforms, returnPath }: SocialPublishPanelProps) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const location = useLocation();
  const returned = (location.state as MetaReturnState | null)?.metaPublish ?? null;
  const status = useSocialStatus();
  const posts = useQuery({
    queryKey: socialPostsQueryKey(asset.id),
    queryFn: () => marketingSocialApi.posts(asset.id),
    refetchInterval: (query) => (query.state.data?.some((post) => post.status === 'Publishing') ? 5000 : false),
  });
  const linked = new Set((status.data?.accounts ?? []).map((account) => account.platform));
  const meta = status.data?.connectMode === 'redirect';
  const direct = useDirectPublishingOnly();
  const offered = (status.data?.platforms ?? socialPlatforms).filter(platform => !direct || metaPlatform(platform));
  // Under Meta the first «Pubblica» is also the login: the form shows before any connection, and the login keeps the request.
  const publishable = Boolean(status.data?.connected || (status.data?.configured && meta && status.data.canManage));
  const usable = (platform: string) => offered.includes(platform) && (status.data?.connected ? linked.has(platform) : meta);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const platforms = chosen ?? (initialPlatforms ?? [asset.channel]).filter(usable);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [earliest] = useState(() => romeInputValue(new Date(Date.now() + 10 * 60 * 1000)));
  const pending = posts.data?.some((post) => post.status === 'Scheduled' || post.status === 'Publishing') ?? false;
  const issues = issuesOf(asset.channel, subject, creative, platforms.length > 0 ? platforms : [asset.channel]);
  const format = (value: string) => formatRomeDateTime(value, i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const scheduleAt = when === 'later' && at ? romeInputToUtc(at) : '';

  const refreshAccounts = useMutation({
    mutationFn: () => marketingSocialApi.status(true),
    onSuccess: (data) => client.setQueryData(socialStatusQueryKey, data),
  });
  const { start, mutation: connect } = useSocialConnect();
  const startConnect = () => start(status.data?.connectMode);
  const publish = useSocialPublish();
  const submit = () =>
    publish.mutate({
      assetId: asset.id,
      platforms,
      scheduledAt: scheduleAt || null,
      returnPath: returnPath ?? studioReturnPath(location.pathname, location.search, asset.id),
    });
  const cancel = useMutation({
    mutationFn: marketingSocialApi.cancel,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: socialPostsRootKey });
      toast.success(t('marketingHub.studio.publish.cancelled'));
    },
  });
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.writeText(publicCopy(asset, (field) => t(`marketingSocial.copy.${field}`), creative)),
    onSuccess: () => toast.success(t('marketingStudio.copied')),
  });

  const toggle = (platform: string, checked: boolean) =>
    setChosen(checked ? [...new Set([...platforms, platform])] : platforms.filter((item) => item !== platform));

  const blocked = dirty || pending || platforms.length === 0 || issues.length > 0 || (when === 'later' && !scheduleAt);

  return (
    <div className="space-y-5" data-testid="social-publish-panel">
      {status.isError ? <Alert variant="danger">{marketingErrorText(status.error, t)}</Alert> : null}
      {returned?.outcome === 'error' ? (
        <Alert variant="danger" data-testid="social-meta-outcome">
          {t('marketingMeta.callback.failed', { reason: t(postErrorKey(returned.error)) })}
        </Alert>
      ) : returned ? (
        <Alert variant="success" data-testid="social-meta-outcome">
          {t(returned.outcome === 'scheduled' ? 'marketingMeta.callback.scheduled' : 'marketingMeta.callback.published')}
        </Alert>
      ) : null}
      {status.data?.configured && meta ? <SocialAccountsCard variant="compact" /> : null}
      {status.data && !status.data.configured ? (
        <Alert
          variant="info"
          title={t('marketingHub.studio.publish.unavailableTitle')}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => copy.mutate()}>
              <Copy aria-hidden="true" className="size-4" />
              {t('marketingHub.studio.publish.copy')}
            </Button>
          }
        >
          {t('marketingHub.studio.publish.unavailable')}
        </Alert>
      ) : null}

      {status.data?.configured && !status.data.connected && !meta ? (
        <div className="space-y-3 rounded-xl bg-muted/50 p-4">
          <p className="font-medium">{t('marketingHub.studio.publish.connectTitle')}</p>
          <p className="text-sm text-foreground/75">
            {t(status.data.canManage ? 'marketingHub.studio.publish.connectText' : 'marketingHub.studio.publish.connectOwnerOnly')}
          </p>
          <div className="flex flex-wrap gap-2">
            {status.data.canManage ? (
              <Button type="button" onClick={startConnect} loading={connect.isPending} data-testid="social-connect">
                <Link2 aria-hidden="true" className="size-4" />
                {t('marketingHub.studio.publish.connect')}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => refreshAccounts.mutate()} loading={refreshAccounts.isPending}>
              <RefreshCw aria-hidden="true" className="size-4" />
              {t('marketingHub.studio.publish.refresh')}
            </Button>
          </div>
          {connect.isError ? <Alert variant="danger">{marketingErrorText(connect.error, t)}</Alert> : null}
        </div>
      ) : null}

      {status.data && publishable ? (
        <div className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t('marketingHub.studio.publish.where')}</legend>
            {offered.map((platform) => {
              const account = status.data.accounts.find((item) => item.platform === platform);
              const id = `publish-${platform}`;
              const note = account ? `· ${account.displayName ?? account.username ?? ''}` : status.data.connected ? `· ${t('marketingHub.studio.publish.notLinked')}` : '';
              return (
                <div key={platform} className="flex items-center gap-3">
                  <Checkbox
                    id={id}
                    checked={platforms.includes(platform)}
                    disabled={!usable(platform)}
                    onCheckedChange={(checked) => toggle(platform, checked === true)}
                    data-testid={`publish-platform-${platform}`}
                  />
                  <Label htmlFor={id} className="font-normal">
                    {t(`marketingStudio.channels.${platform}`)}
                    {note ? <span className="ml-1 text-foreground/60">{note}</span> : null}
                  </Label>
                </div>
              );
            })}
            <button type="button" className="text-sm text-primary-text underline-offset-2 hover:underline" onClick={startConnect} hidden={!status.data.canManage || meta}>
              {t('marketingHub.studio.publish.manageAccounts')}
            </button>
          </fieldset>

          <div className="space-y-2">
            <Segmented
              label={t('marketingHub.studio.publish.when')}
              value={when}
              onValueChange={setWhen}
              options={[
                { value: 'now', label: t('marketingHub.studio.publish.now'), icon: Send },
                { value: 'later', label: t('marketingHub.studio.publish.later'), icon: CalendarClock },
              ]}
            />
            {when === 'later' ? (
              <div className="space-y-1.5">
                <Label htmlFor="publish-at">{t('marketingHub.studio.publish.at')}</Label>
                <Input id="publish-at" type="datetime-local" min={earliest} value={at} onChange={(event) => setAt(event.target.value)} data-testid="publish-at" />
              </div>
            ) : null}
          </div>

          {issues.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-destructive">
              {issues.map((issue) => (
                <li key={issue}>{t(`marketingHub.studio.issues.${issue}`)}</li>
              ))}
            </ul>
          ) : null}
          {dirty ? <p className="text-sm text-foreground/75">{t('marketingHub.studio.publish.saveFirst')}</p> : null}
          {pending ? <p className="text-sm text-foreground/75">{t('marketingHub.studio.publish.pending')}</p> : null}
          <p className="text-sm text-foreground/75">{t('marketingHub.studio.publish.approvalNote')}</p>
          {meta && (!status.data.connected || status.data.reconnectRequired) ? (
            <p className="text-sm text-foreground/75" data-testid="social-first-publish">
              {t('marketingMeta.panel.firstPublish')}
            </p>
          ) : null}
          {meta && status.data.canManage && (!status.data.connected || warningOf(status.data)) ? <FacebookAccountNote /> : null}
          <Button type="button" onClick={submit} disabled={blocked} loading={publish.isPending} data-testid="social-publish">
            {when === 'later' ? <CalendarClock aria-hidden="true" className="size-4" /> : <Send aria-hidden="true" className="size-4" />}
            {t(when === 'later' ? 'marketingHub.studio.publish.schedule' : 'marketingHub.studio.publish.publishNow')}
          </Button>
          {publish.isError ? <Alert variant="danger">{marketingErrorText(publish.error, t)}</Alert> : null}
        </div>
      ) : null}

      {posts.data && posts.data.length > 0 ? (
        <section className="space-y-2" aria-labelledby="social-posts-title">
          <h3 id="social-posts-title" className="text-sm font-semibold">
            {t('marketingHub.studio.publish.history')}
          </h3>
          <ul className="space-y-2">
            {posts.data.map((post) => (
              <PostRow key={post.id} post={post} format={format} onCancel={() => cancel.mutate(post.id)} cancelling={cancel.isPending} />
            ))}
          </ul>
          {cancel.isError ? <Alert variant="danger">{marketingErrorText(cancel.error, t)}</Alert> : null}
        </section>
      ) : null}
    </div>
  );
}

function PostRow({ post, format, onCancel, cancelling }: { post: SocialPost; format: (value: string) => string; onCancel: () => void; cancelling: boolean }) {
  const { t } = useTranslation();
  const when = post.publishedAt ?? post.scheduledAt ?? post.createdAt;
  return (
    <li className="space-y-1.5 rounded-xl p-3 ring-1 ring-inset ring-border" data-testid="social-post-row">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={STATUS_VARIANT[post.status]}>{t(`marketingHub.studio.publish.status.${post.status}`)}</Badge>
        <span className="text-sm">{post.platforms.map((platform) => t(`marketingStudio.channels.${platform}`)).join(', ')}</span>
        <span className="text-sm text-foreground/65">· {format(when)}</span>
        {post.status === 'Scheduled' ? (
          <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={onCancel} disabled={cancelling}>
            <XCircle aria-hidden="true" className="size-4" />
            {t('marketingHub.studio.publish.cancel')}
          </Button>
        ) : null}
      </div>
      {post.results.length > 0 ? (
        <ul className="space-y-1 text-sm">
          {post.results.map((result) => (
            <li key={result.platform} className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">{t(`marketingStudio.channels.${result.platform}`)}:</span>
              {result.success ? (
                result.postUrl && /^https:\/\//i.test(result.postUrl) ? (
                  <a href={result.postUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary-text underline">
                    {t('marketingHub.studio.publish.open')}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ) : (
                  <span>{t('marketingHub.studio.publish.status.Published')}</span>
                )
              ) : (
                <span className="text-destructive">{t(postErrorKey(result.error))}</span>
              )}
            </li>
          ))}
        </ul>
      ) : post.status === 'Failed' ? (
        <p className="text-sm text-destructive">{t(postErrorKey(post.error))}</p>
      ) : null}
    </li>
  );
}
