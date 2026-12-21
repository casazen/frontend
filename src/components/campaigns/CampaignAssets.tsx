import { useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronDown, Images, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClient } from '@/api/client';
import { assetQueryKey, saveAssetDraft, type GeneratedContent } from '@/api/marketing-studio.api';
import { TONE_STYLES } from '@/components/shared/calm/calm-tone';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { channelKind, type ChannelKind } from '@/features/marketing/channel-kind';
import { ContentCover } from '@/features/marketing/channel-visual';
import { eventDateText } from '@/features/marketing/event-date';
import { EventConfidenceBadge, EventSourceLink } from '@/features/marketing/event-finder';
import { publicCopy } from '@/features/marketing/social/public-copy';
import { isSocialChannel } from '@/features/marketing/studio/channel-rules';
import { ContentStudioDialog } from '@/features/marketing/studio/content-studio';
import { SocialPostPreview } from '@/features/marketing/studio/social-post-preview';
import { LibraryCampaignActions } from '@/features/marketing/viewer/library-campaign-actions';
import { useLibraryStudioNotice } from '@/features/marketing/viewer/library-studio-notice';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { refreshCampaign } from '@/queries/campaigns';
import { useProperties } from '@/queries/use-properties';
import { cn } from '@/lib/utils';
import { MarketingError } from './MarketingInputs';

const assets = '/campaigns/studio/assets';

type Filter = 'all' | ChannelKind;
const FILTERS: readonly Filter[] = ['all', 'email', 'social', 'ads'];

interface CampaignAssetsProps {
  /** Opens the form that makes a new post or advert, offered while the library is empty. */
  onCreate?: () => void;
  /** Shows only the content of these kinds of channel; every content when absent. */
  kinds?: readonly ChannelKind[];
}

export function CampaignAssets({ onCreate, kinds }: CampaignAssetsProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const client = useQueryClient();
  const list = useQuery({ queryKey: assetQueryKey, queryFn: () => ApiClient.get<GeneratedContent[]>(assets) });
  const properties = useProperties({ mode: 'short' });
  const [search, setSearch] = useSearchParams();
  // `?studio=` opens a content by its address: the Facebook login of a «Pubblica» comes back to it.
  const [studioId, setStudioIdState] = useState<string | null>(() => search.get('studio'));
  const setStudioId = (id: string | null) => {
    setStudioIdState(id);
    if (id === null && search.has('studio')) {
      const next = new URLSearchParams(search);
      next.delete('studio');
      setSearch(next, { replace: true, state: null });
    }
  };
  const [filter, setFilter] = useState<Filter>('all');
  const propertyOf = (id: string | null | undefined) => properties.data?.find((property) => property.id === id);
  const studioAsset = list.data?.find((item) => item.id === studioId);
  const studioCampaignId = studioAsset?.channel === 'email' || studioAsset?.channel === 'newsletter' ? studioAsset.campaignId : null;
  const studioNotice = useLibraryStudioNotice(studioCampaignId);
  const items = (list.data ?? []).filter((item) => !kinds || kinds.includes(channelKind(item.channel)));
  const countOf = (value: Filter) => (value === 'all' ? items.length : items.filter((item) => channelKind(item.channel) === value).length);
  const shown = filter === 'all' ? items : items.filter((item) => channelKind(item.channel) === filter);

  return (
    <section className="space-y-4" aria-labelledby={titleId} data-testid="content-library">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-info-soft text-info-foreground">
              <Images className="size-4" />
            </span>
            {t('marketingHub.library.title')}
          </h2>
          <p className="max-w-prose text-sm text-foreground/75">{t('marketingHub.library.intro')}</p>
        </div>
        {items.length > 0 ? (
          <div role="group" aria-label={t('marketingHub.library.filterLabel')} className="flex flex-wrap gap-2">
            {FILTERS.filter((value) => value === 'all' || countOf(value) > 0).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                data-testid={`content-filter-${value}`}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ring-1 ring-inset pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  filter === value ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-border hover:bg-muted',
                )}
              >
                {t(`marketingHub.library.filters.${value}`)}
                <span className="tabular-nums opacity-80">{countOf(value)}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <MarketingError error={list.error} />
      {list.isLoading ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <span className="sr-only">{t('campaigns.loading')}</span>
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : null}
      {list.data && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-8 text-center" data-testid="content-library-empty">
          <span aria-hidden="true" className="grid size-14 place-items-center rounded-2xl bg-info-soft text-info-foreground">
            <Images className="size-7" />
          </span>
          <p className="max-w-sm text-foreground/80">{t('marketingStudio.emptyAssets')}</p>
          {onCreate ? (
            <Button type="button" variant="soft" onClick={onCreate}>
              <Sparkles aria-hidden="true" className="size-4" />
              {t('marketingHub.library.create')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {shown.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => (
            <Asset
              key={item.id}
              item={item}
              propertyName={propertyOf(item.propertyId)?.name}
              photoUrls={propertyOf(item.propertyId)?.photoUrls}
              onOpenStudio={() => setStudioId(item.id)}
            />
          ))}
        </div>
      ) : null}
      <ContentStudioDialog
        assetId={studioId}
        propertyName={propertyOf(studioAsset?.propertyId)?.name}
        notice={studioNotice}
        onOpenChange={(open) => !open && setStudioId(null)}
        onSaved={studioCampaignId ? () => void refreshCampaign(client) : undefined}
      />
    </section>
  );
}

const POST_TONES = {
  Scheduled: 'info',
  Publishing: 'warning',
  Published: 'success',
  PartiallyPublished: 'warning',
  Failed: 'danger',
  Cancelled: 'neutral',
} as const;

function AssetStatus({ item }: { item: GeneratedContent }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const post = flags.marketingSocialHub ? item.latestPost : null;
  if (post) {
    const style = TONE_STYLES[POST_TONES[post.status]];
    return (
      <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm', style.badge, style.accent)} data-testid="asset-post-status">
        {t(`marketingHub.studio.publish.status.${post.status}`)}
      </span>
    );
  }
  const [key, tone] = item.campaignId
    ? (['inCampaign', 'info'] as const)
    : item.approvedAt
      ? (['approved', 'success'] as const)
      : (['toReview', 'warning'] as const);
  const style = TONE_STYLES[tone];
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm', style.badge, style.accent)}>{t(`marketingHub.library.status.${key}`)}</span>;
}

interface AssetProps {
  item: GeneratedContent;
  propertyName?: string;
  photoUrls?: readonly string[];
  onOpenStudio: () => void;
}

function Asset({ item, propertyName, photoUrls, onOpenStudio }: AssetProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const client = useQueryClient();
  const [showResults, setResults] = useState(false);
  const [open, setOpen] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey: assetQueryKey });
  const approve = useMutation({
    mutationFn: () => ApiClient.post<GeneratedContent>(assets + '/' + item.id + '/approve', {}),
    onSuccess: refresh,
  });
  const dismiss = useMutation({
    mutationFn: () => ApiClient.post<void>(assets + '/' + item.id + '/dismiss', {}),
    onSuccess: refresh,
  });
  const draft = useMutation({
    mutationFn: () => saveAssetDraft(item.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success(t('campaigns.draft.created'));
    },
  });
  const report = useQuery({
    queryKey: ['marketing-asset-results', item.id],
    enabled: showResults,
    queryFn: () =>
      ApiClient.get<{
        clicks: number;
        bookings: number;
        revenueByCurrency: { currency: string; revenue: number }[];
        externalDestination: boolean;
      }>(assets + '/' + item.id + '/results'),
  });
  const email = item.channel === 'email' || item.channel === 'newsletter';
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.writeText(publicCopy(item, (field) => t(`marketingSocial.copy.${field}`))),
    onSuccess: () => toast.success(t('marketingStudio.copied')),
  });
  const social = isSocialChannel(item.channel);
  const studio = flags.marketingContentStudio && Boolean(item.content) && (email || social);
  const created = new Date(item.createdAt);
  const createdAt = Number.isNaN(created.getTime()) ? '' : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(created);
  return (
    <article
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card', open && 'sm:col-span-2 xl:col-span-3')}
      data-testid="content-card"
      data-channel={item.channel}
    >
      <ContentCover channel={item.channel} pictures={[...(item.content?.mediaUrls ?? []), ...(photoUrls ?? [])]} className={open ? 'h-28' : undefined}>
        <AssetStatus item={item} />
      </ContentCover>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <button type="button" className="flex w-full items-start gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block break-words font-semibold leading-snug">{item.subject}</span>
            {item.sourceEvent ? (
              <span className="flex items-center gap-1.5 text-sm text-primary-text">
                <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {item.sourceEvent.name} · {eventDateText(item.sourceEvent.date, i18n.language)}
                </span>
              </span>
            ) : null}
            <span className="block text-xs text-foreground/70">{[propertyName, createdAt].filter(Boolean).join(' · ')}</span>
          </span>
          <ChevronDown aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0 text-foreground/60 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
        </button>
        {!open ? <p className="line-clamp-2 text-sm text-foreground/75">{item.content?.body || item.body}</p> : null}
        {studio ? (
          <div className="mt-auto flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={onOpenStudio} data-testid="asset-open-studio">
              <Sparkles aria-hidden="true" className="size-4" />
              {t('marketingHub.studio.open')}
            </Button>
            {open ? <span className="text-sm text-foreground/75">{t('marketingHub.studio.openHint')}</span> : null}
          </div>
        ) : null}
        {open && (
          <div className="space-y-3 border-t pt-3">
            {studio && social && item.content && isSocialChannel(item.channel) ? (
              <SocialPostPreview
                platform={item.channel}
                creative={{ ...item.content, hashtags: item.content.hashtags ?? [], mediaUrls: item.content.mediaUrls ?? [] }}
                accountName={propertyName ?? t('marketingHub.studio.preview.sender')}
              />
            ) : (
              <p className="whitespace-pre-wrap">{item.body}</p>
            )}
            {item.sourceEvent && (
              <div className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm">
                <p>
                  <strong>{item.sourceEvent.name}</strong> &middot; {eventDateText(item.sourceEvent.date, i18n.language)}
                </p>
                <EventConfidenceBadge confidence={item.sourceEvent.confidence} />
                {item.sourceEvent.description ? <p>{item.sourceEvent.description}</p> : null}
                <EventSourceLink source={item.sourceEvent.source} />
              </div>
            )}
            {(['keywords', 'audience', 'budget'] as const).map(
              (key) =>
                item[key] && (
                  <p key={key}>
                    <strong>{t('marketingStudio.' + key)}</strong> {item[key]}
                  </p>
                ),
            )}
            <div className="flex flex-wrap gap-2">
              {email && item.campaignId && flags.marketingCampaignViewer && flags.marketingContentStudio ? (
                <LibraryCampaignActions campaignId={item.campaignId} onEdit={studio ? onOpenStudio : undefined} />
              ) : email ? (
                <Button disabled={draft.isPending || draft.isSuccess} onClick={() => draft.mutate()}>
                  {t('campaigns.editor.saveDraft')}
                </Button>
              ) : item.approvedAt ? (
                <Button onClick={() => copy.mutate()}>{t('marketingStudio.copy')}</Button>
              ) : (
                <Button disabled={approve.isPending} onClick={() => approve.mutate()}>
                  {t('marketingStudio.approve')}
                </Button>
              )}
              <Button variant="outline" onClick={() => setResults(!showResults)}>
                {t(showResults ? 'campaigns.report.hide' : 'campaigns.report.view')}
              </Button>
              {!item.approvedAt && !item.campaignId && (
                <Button variant="ghost" disabled={dismiss.isPending} onClick={() => dismiss.mutate()}>
                  {t('marketingStudio.dismiss')}
                </Button>
              )}
            </div>
            <MarketingError error={dismiss.error ?? approve.error ?? draft.error ?? copy.error ?? report.error} />
            {showResults && report.data && (
              <dl className="grid grid-cols-3 gap-2">
                {(['clicks', 'bookings'] as const)
                  .filter((key) => !report.data.externalDestination || key === 'clicks')
                  .map((key) => (
                    <div key={key} className="rounded-xl bg-muted/50 p-3">
                      <dt className="text-xs text-foreground/70">{t('marketingStudio.' + key)}</dt>
                      <dd className="text-xl font-bold tabular-nums">{report.data[key]}</dd>
                    </div>
                  ))}
                {!report.data.externalDestination &&
                  report.data.revenueByCurrency.map((row) => (
                    <div key={row.currency} className="rounded-xl bg-muted/50 p-3">
                      <dt className="text-xs text-foreground/70">{t('marketingStudio.revenue')}</dt>
                      <dd className="text-xl font-bold tabular-nums">
                        {row.revenue} {row.currency}
                      </dd>
                    </div>
                  ))}
              </dl>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
