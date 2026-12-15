import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  List,
  Megaphone,
  PenLine,
  Plus,
  RotateCcw,
  Share2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { approveAsset, assetQueryKey, type GeneratedContent } from '@/api/marketing-studio.api';
import { marketingSocialApi, socialPlatforms, type SocialPostFilter, type SocialPostItem, type SocialPostStatus } from '@/api/marketing-social.api';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { metaPlatform, useDirectPublishingOnly } from './use-direct-publishing';
import { addDays, endOfMonth, formatRomeDateTime, romeDateOf, romeWallClock, romeWallTimeToUtc, startOfMonth, startOfWeek, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useMarketingAssets } from '@/queries/marketing-assets';
import { useProperties } from '@/queries/use-properties';
import { useCancelSocialPost, useRefreshSocialPosts, useRescheduleSocialPost, useSocialPostList } from '@/queries/marketing-social-posts';
import { channelKind } from '../channel-kind';
import { ChannelLogo } from '../channel-logos';
import { marketingErrorText } from '../marketing-error';
import { META_SOCIAL_PAGE_PATH, openFacebookLogin } from '../meta/meta-callback';
import { isSocialChannel } from '../studio/channel-rules';
import { ContentStudioDialog } from '../studio/content-studio';
import { postErrorKey } from '../studio/publish-errors';
import { publicCopy } from './public-copy';
import { SocialAccountsCard } from './social-accounts-card';
import { SocialPostWizard, type SocialWizardKind } from './social-post-wizard';

const STATUS_FILTERS = ['all', 'toPublish', 'scheduled', 'published', 'failed'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const STATUSES_OF: Record<Exclude<StatusFilter, 'all' | 'toPublish'>, SocialPostStatus[]> = {
  scheduled: ['Scheduled'],
  published: ['Published'],
  failed: ['Failed', 'PartiallyPublished'],
};

const STATUS_VARIANT: Record<SocialPostStatus, 'secondary' | 'warning' | 'success' | 'destructive' | 'outline'> = {
  Scheduled: 'secondary',
  Publishing: 'warning',
  Published: 'success',
  PartiallyPublished: 'warning',
  Failed: 'destructive',
  Cancelled: 'outline',
};

const DAY_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };
const pad = (value: number) => String(value).padStart(2, '0');

// The host plans on Italian time wherever the browser is: the inputs show and read the Rome wall clock.
function romeInputValue(instant: Date | string): string {
  const wall = romeWallClock(instant);
  return wall ? `${wall.date}T${pad(wall.hour)}:${pad(wall.minute)}` : '';
}

function romeInputToUtc(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? romeWallTimeToUtc(match[1], match[2]) : '';
}

function wizardFrom(value: string | null): SocialWizardKind | null {
  return value === 'post' || value === 'ad' ? value : null;
}

export function SocialPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const direct = useDirectPublishingOnly();
  const [search, setSearch] = useSearchParams();
  const [wizard, setWizard] = useState<SocialWizardKind | null>(() => wizardFrom(search.get('new')));
  // `?studio=` opens a content by its address: the Facebook login of a «Pubblica» comes back to it.
  const [studioId, setStudioId] = useState<string | null>(() => search.get('studio'));
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [platform, setPlatform] = useState<string>('all');
  const [month, setMonth] = useState(() => startOfMonth(todayInRome()));
  const assets = useMarketingAssets();
  const properties = useProperties({ mode: 'short' });

  const dropParam = (name: string) => {
    if (!search.has(name)) return;
    const next = new URLSearchParams(search);
    next.delete(name);
    setSearch(next, { replace: true, state: null });
  };
  const openWizard = (kind: SocialWizardKind) => setWizard(kind);
  const closeWizard = () => {
    setWizard(null);
    dropParam('new');
  };
  const closeStudio = () => {
    setStudioId(null);
    dropParam('studio');
  };

  const filter = useMemo<SocialPostFilter>(() => {
    const value: SocialPostFilter = {};
    if (status !== 'all' && status !== 'toPublish') value.status = STATUSES_OF[status];
    if (platform !== 'all') value.platform = platform;
    if (view === 'calendar') {
      value.from = romeWallTimeToUtc(month, '00:00');
      value.to = romeWallTimeToUtc(addDays(endOfMonth(month), 1), '00:00');
    }
    return value;
  }, [status, platform, view, month]);
  const list = useSocialPostList(filter, status !== 'toPublish');
  const posts = useMemo(() => list.data?.pages.flatMap((page) => page.items) ?? [], [list.data]);

  const social = (assets.data ?? []).filter((asset) => isSocialChannel(asset.channel));
  const toPublish = social.filter(
    (asset) => (!asset.latestPost || asset.latestPost.status === 'Cancelled') && (platform === 'all' || asset.channel === platform),
  );
  const ads = (assets.data ?? []).filter((asset) => channelKind(asset.channel) === 'ads');
  const studioAsset = assets.data?.find((asset) => asset.id === studioId);
  const studioProperty = properties.data?.find((property) => property.id === studioAsset?.propertyId)?.name;

  return (
    <div className="min-w-0 space-y-6" data-testid="social-page">
      <PageHeader
        icon={Share2}
        title={t('nav.crmSocial')}
        description={t(direct ? 'marketingSocial.page.directIntro' : 'marketingSocial.page.intro')}
        primary={{ label: t('marketingSocial.page.newPost'), icon: Plus, onClick: () => openWizard('post'), testId: 'social-new-post' }}
        secondary={direct ? [] : [{ label: t('marketingSocial.page.newAd'), icon: Megaphone, onClick: () => openWizard('ad'), testId: 'social-new-ad' }]}
      />
      {flags.marketingSocialPublishing ? <SocialAccountsCard variant="full" /> : null}

      <section className="space-y-4" aria-labelledby="social-posts-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="social-posts-heading" className="text-lg font-semibold">
            {t('marketingSocial.page.postsTitle')}
          </h2>
          <Segmented
            label={t('marketingSocial.page.viewLabel')}
            value={view}
            onValueChange={setView}
            options={[
              { value: 'list', label: t('marketingSocial.page.viewList'), icon: List, testId: 'social-view-list' },
              { value: 'calendar', label: t('marketingSocial.page.viewCalendar'), icon: CalendarDays, testId: 'social-view-calendar' },
            ]}
          />
        </div>
        <FilterChips
          label={t('marketingSocial.filters.statusLabel')}
          value={status}
          options={STATUS_FILTERS.filter((value) => view === 'list' || value !== 'toPublish').map((value) => ({
            value,
            label: t(`marketingSocial.filters.status.${value}`),
          }))}
          onChange={(value) => setStatus(value as StatusFilter)}
          testId="social-status-filter"
        />
        <FilterChips
          label={t('marketingSocial.filters.platformLabel')}
          value={platform}
          options={[{ value: 'all', label: t('marketingSocial.filters.allPlatforms') }, ...socialPlatforms.filter(value => !direct || metaPlatform(value)).map((value) => ({ value, label: t(`marketingStudio.channels.${value}`) }))]}
          onChange={setPlatform}
          testId="social-platform-filter"
        />

        {status === 'toPublish' ? (
          <ToPublishList assets={toPublish} loading={assets.isPending} error={assets.error} onOpen={setStudioId} />
        ) : (
          <>
            {list.isError ? <Alert variant="danger">{marketingErrorText(list.error, t)}</Alert> : null}
            {view === 'calendar' ? <MonthCalendar month={month} posts={posts} onMonth={setMonth} onOpen={setStudioId} /> : null}
            {list.isPending ? (
              <div role="status" className="space-y-3">
                <span className="sr-only">{t('campaigns.loading')}</span>
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </div>
            ) : view === 'list' ? (
              posts.length === 0 ? (
                <EmptyPosts onCreate={() => openWizard('post')} />
              ) : (
                <ul className="space-y-3" data-testid="social-post-list">
                  {posts.map((post) => (
                    <PostRow key={post.id} post={post} onOpen={() => setStudioId(post.assetId)} />
                  ))}
                </ul>
              )
            ) : null}
            {list.hasNextPage ? (
              <Button type="button" variant="outline" onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage} data-testid="social-load-more">
                {t('marketingSocial.page.loadMore')}
              </Button>
            ) : null}
          </>
        )}
      </section>

      {!direct && ads.length > 0 ? <AdsSection ads={ads} /> : null}

      <SocialPostWizard open={wizard !== null} initialKind={wizard ?? 'post'} onOpenChange={(open) => !open && closeWizard()} />
      <ContentStudioDialog assetId={studioId} propertyName={studioProperty} onOpenChange={(open) => !open && closeStudio()} />
    </div>
  );
}

interface FilterChipsProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  testId: string;
}

function FilterChips({ label, value, options, onChange, testId }: FilterChipsProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2" data-testid={testId}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          data-testid={`${testId}-${option.value}`}
          className={cn(
            'inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium ring-1 ring-inset pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === option.value ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-border hover:bg-muted',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function EmptyPosts({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation();
  const direct = useDirectPublishingOnly();
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-8 text-center" data-testid="social-posts-empty">
      <Share2 aria-hidden="true" className="size-8 text-foreground/60" />
      <p className="max-w-sm text-foreground/80">{t(direct ? 'marketingSocial.page.directEmpty' : 'marketingSocial.page.empty')}</p>
      <Button type="button" variant="soft" onClick={onCreate}>
        <Plus aria-hidden="true" className="size-4" />
        {t('marketingSocial.page.newPost')}
      </Button>
    </div>
  );
}

function useRetrySocialPost() {
  const { t } = useTranslation();
  const refresh = useRefreshSocialPosts();
  return useMutation({
    mutationFn: (post: SocialPostItem) => marketingSocialApi.retry(post.id, `${META_SOCIAL_PAGE_PATH}?studio=${post.assetId}`),
    onSuccess: (response, post) => {
      if (response.outcome === 'connect_required') {
        if (!openFacebookLogin(response.authorizeUrl ?? '', `${META_SOCIAL_PAGE_PATH}?studio=${post.assetId}`)) toast.error(t('marketingMeta.errors.loginUnavailable'));
        return;
      }
      refresh();
      toast.success(t('marketingSocial.post.retried'));
    },
  });
}

function PostRow({ post, onOpen }: { post: SocialPostItem; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const cancel = useCancelSocialPost();
  const retry = useRetrySocialPost();
  const reschedule = useRescheduleSocialPost();
  const [moving, setMoving] = useState(false);
  const [at, setAt] = useState(() => (post.scheduledAt ? romeInputValue(post.scheduledAt) : ''));
  const [earliest] = useState(() => romeInputValue(new Date(Date.now() + 10 * 60 * 1000)));
  const when = formatRomeDateTime(post.when, i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const failures = post.results.filter((result) => !result.success);
  const links = post.results.filter((result) => result.success && result.postUrl && /^https:\/\//i.test(result.postUrl));
  const error = cancel.error ?? retry.error ?? reschedule.error;
  const target = romeInputToUtc(at);

  return (
    <li className="flex min-w-0 gap-3 rounded-2xl border bg-card p-3 sm:p-4" data-testid="social-post-row" data-status={post.status}>
      {post.mediaUrl && /^https:\/\//i.test(post.mediaUrl) ? (
        <img src={post.mediaUrl} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover sm:size-20" />
      ) : (
        <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted sm:size-20">
          <ChannelLogo channel={post.channel} />
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={STATUS_VARIANT[post.status]}>{t(`marketingHub.studio.publish.status.${post.status}`)}</Badge>
          <span className="text-sm">{post.platforms.map((platform) => t(`marketingStudio.channels.${platform}`)).join(', ')}</span>
          <span className="text-sm text-foreground/70">· {when}</span>
        </div>
        <p className="break-words font-semibold leading-snug">{post.subject}</p>
        {post.captionExcerpt ? <p className="line-clamp-2 break-words text-sm text-foreground/75">{post.captionExcerpt}</p> : null}
        {failures.length > 0 ? (
          <ul className="space-y-1 text-sm text-destructive">
            {failures.map((result) => (
              <li key={result.platform}>
                {t(`marketingStudio.channels.${result.platform}`)}: {t(postErrorKey(result.error))}
              </li>
            ))}
          </ul>
        ) : post.status === 'Failed' ? (
          <p className="text-sm text-destructive">{t(postErrorKey(post.error))}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onOpen} data-testid="social-post-open">
            <PenLine aria-hidden="true" className="size-4" />
            {t('marketingSocial.post.open')}
          </Button>
          {links.map((result) => (
            <Button key={result.platform} asChild size="sm" variant="ghost">
              <a href={result.postUrl!} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden="true" className="size-4" />
                {t('marketingSocial.post.view', { platform: t(`marketingStudio.channels.${result.platform}`) })}
              </a>
            </Button>
          ))}
          {post.canRetry ? (
            <Button type="button" size="sm" onClick={() => retry.mutate(post)} loading={retry.isPending} data-testid="social-post-retry">
              <RotateCcw aria-hidden="true" className="size-4" />
              {t('marketingSocial.post.retry')}
            </Button>
          ) : null}
          {post.canReschedule ? (
            <Button type="button" size="sm" variant="outline" onClick={() => setMoving(!moving)} aria-expanded={moving} data-testid="social-post-reschedule">
              <CalendarClock aria-hidden="true" className="size-4" />
              {t('marketingSocial.post.reschedule')}
            </Button>
          ) : null}
          {post.canCancel ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => cancel.mutate(post.id, { onSuccess: () => toast.success(t('marketingHub.studio.publish.cancelled')) })}
              loading={cancel.isPending}
              data-testid="social-post-cancel"
            >
              <XCircle aria-hidden="true" className="size-4" />
              {t('marketingHub.studio.publish.cancel')}
            </Button>
          ) : null}
        </div>
        {moving ? (
          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3">
            <div className="space-y-1.5">
              <Label htmlFor={`move-${post.id}`}>{t('marketingSocial.post.newTime')}</Label>
              <Input id={`move-${post.id}`} type="datetime-local" min={earliest} value={at} onChange={(event) => setAt(event.target.value)} data-testid="social-post-new-time" />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!target}
              loading={reschedule.isPending}
              onClick={() =>
                reschedule.mutate(
                  { postId: post.id, scheduledAt: target },
                  {
                    onSuccess: () => {
                      setMoving(false);
                      toast.success(t('marketingSocial.post.rescheduled'));
                    },
                  },
                )
              }
              data-testid="social-post-save-time"
            >
              {t('marketingSocial.post.saveTime')}
            </Button>
          </div>
        ) : null}
        {error ? <Alert variant="danger">{marketingErrorText(error, t)}</Alert> : null}
      </div>
    </li>
  );
}

function ToPublishList({ assets, loading, error, onOpen }: { assets: GeneratedContent[]; loading: boolean; error: unknown; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  if (error) return <Alert variant="danger">{marketingErrorText(error, t)}</Alert>;
  if (loading) return <Skeleton className="h-24 rounded-2xl" />;
  if (assets.length === 0) return <p className="text-sm text-foreground/75" data-testid="social-to-publish-empty">{t('marketingSocial.page.nothingToPublish')}</p>;
  return (
    <ul className="space-y-3" data-testid="social-to-publish">
      {assets.map((asset) => (
        <li key={asset.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 sm:p-4" data-testid="social-to-publish-row">
          <ChannelLogo channel={asset.channel} />
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold">{asset.subject}</p>
            <p className="text-xs text-foreground/70">{formatRomeDateTime(asset.createdAt, i18n.language, DAY_FORMAT)}</p>
          </div>
          <Button type="button" size="sm" onClick={() => onOpen(asset.id)}>
            <PenLine aria-hidden="true" className="size-4" />
            {t('marketingSocial.post.openToPublish')}
          </Button>
        </li>
      ))}
    </ul>
  );
}

function MonthCalendar({ month, posts, onMonth, onOpen }: { month: string; posts: SocialPostItem[]; onMonth: (month: string) => void; onOpen: (assetId: string) => void }) {
  const { t, i18n } = useTranslation();
  const first = startOfWeek(month);
  const last = endOfMonth(month);
  const days: string[] = [];
  for (let day = first; day <= last || days.length % 7 !== 0; day = addDays(day, 1)) days.push(day);
  const byDay = new Map<string, SocialPostItem[]>();
  for (const post of posts) {
    const day = romeDateOf(post.when);
    byDay.set(day, [...(byDay.get(day) ?? []), post]);
  }
  const title = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}T12:00:00Z`));
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', timeZone: 'UTC' });
  const today = todayInRome();
  return (
    <div className="space-y-3" data-testid="social-calendar">
      <div className="flex items-center gap-2">
        <Button type="button" size="icon" variant="ghost" aria-label={t('marketingSocial.calendar.previous')} onClick={() => onMonth(startOfMonth(addDays(month, -1)))}>
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        <p className="min-w-40 text-center font-semibold capitalize" aria-live="polite">
          {title}
        </p>
        <Button type="button" size="icon" variant="ghost" aria-label={t('marketingSocial.calendar.next')} onClick={() => onMonth(addDays(last, 1))}>
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <ol className="grid grid-cols-7 gap-1 text-xs" aria-label={title}>
        {days.slice(0, 7).map((day) => (
          <li key={`head-${day}`} aria-hidden="true" className="px-1 pb-1 font-medium text-foreground/70">
            {weekday.format(new Date(`${day}T12:00:00Z`))}
          </li>
        ))}
        {days.map((day) => {
          const inMonth = day.slice(0, 7) === month.slice(0, 7);
          const items = byDay.get(day) ?? [];
          return (
            <li
              key={day}
              className={cn('min-h-20 min-w-0 rounded-lg border p-1', !inMonth && 'bg-muted/40 text-foreground/50', day === today && 'ring-2 ring-primary')}
              data-testid={items.length > 0 ? 'social-calendar-day' : undefined}
            >
              <span className="block tabular-nums">{Number(day.slice(8))}</span>
              <ul className="space-y-1">
                {items.map((post) => (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(post.assetId)}
                      className="flex w-full min-w-0 items-center gap-1 rounded bg-muted px-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title={post.subject}
                    >
                      <span className={cn('size-2 shrink-0 rounded-full', post.status === 'Failed' ? 'bg-destructive' : post.status === 'Published' ? 'bg-success' : 'bg-info')} aria-hidden="true" />
                      <span className="min-w-0 truncate">{post.subject}</span>
                      <span className="sr-only">· {t(`marketingHub.studio.publish.status.${post.status}`)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function AdsSection({ ads }: { ads: GeneratedContent[] }) {
  const { t } = useTranslation();
  return (
    <section className="space-y-3" aria-labelledby="social-ads-heading" data-testid="social-ads">
      <div className="space-y-1">
        <h2 id="social-ads-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Megaphone aria-hidden="true" className="size-5" />
          {t('marketingSocial.ads.title')}
        </h2>
        <p className="max-w-prose text-sm text-foreground/75">{t('marketingSocial.ads.intro')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ads.map((ad) => (
          <AdCard key={ad.id} ad={ad} />
        ))}
      </div>
    </section>
  );
}

// An advert is copied into the ads manager of the network: CasaZen does not buy it. Copying it is what the host approves.
function AdCard({ ad }: { ad: GeneratedContent }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const copy = useMutation({
    mutationFn: async () => {
      const current = ad.approvedAt ? ad : { ...ad, ...(await approveAsset(ad.id)) };
      await navigator.clipboard.writeText(publicCopy(current, (field) => t(`marketingSocial.copy.${field}`)));
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: assetQueryKey });
      toast.success(t('marketingStudio.copied'));
    },
  });
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-2xl border bg-card p-4" data-testid="social-ad-card">
      <div className="flex items-center gap-2">
        <ChannelLogo channel={ad.channel} />
        <span className="text-sm font-medium">{t(`marketingStudio.channels.${ad.channel}`)}</span>
      </div>
      <p className="break-words font-semibold">{ad.content?.headline || ad.subject}</p>
      <p className="line-clamp-3 break-words text-sm text-foreground/75">{ad.content?.body || ad.body}</p>
      <Button type="button" size="sm" className="mt-auto self-start" onClick={() => copy.mutate()} loading={copy.isPending} data-testid="social-ad-copy">
        <Copy aria-hidden="true" className="size-4" />
        {t('marketingStudio.copy')}
      </Button>
      {copy.isError ? <Alert variant="danger">{marketingErrorText(copy.error, t)}</Alert> : null}
    </article>
  );
}
