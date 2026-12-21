import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Monitor, PenLine, RotateCcw, Send, Smartphone, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  assetQueryKey,
  singleAssetQueryKey,
  contentStudioApi,
  marketingStudioApi,
  revisionsQueryKey,
  type AssetRevision,
  type GeneratedContent,
  type MarketingCreative,
} from '@/api/marketing-studio.api';
import type { SocialPlatform } from '@/api/marketing-social.api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useDirectPublishingOnly } from '../social/use-direct-publishing';
import { getHttpStatus } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { marketingErrorText } from '../marketing-error';
import type { MetaReturnState } from '../meta/meta-callback';
import {
  CTA_MAX,
  HEADLINE_MAX,
  INSTRUCTION_MAX,
  PREHEADER_MAX,
  SUBJECT_MAX,
  caption,
  captionMax,
  creativeOf,
  hashtagsMax,
  isEmailChannel,
  isSocialChannel,
  issuesOf,
  mediaMax,
  normalizeHashtag,
  paragraphsHtml,
  sameCreative,
} from './channel-rules';
import { EmailRenderPreview, type PreviewDevice } from './email-render-preview';
import { SenderNotice } from './sender-notice';
import { SocialPostPreview } from './social-post-preview';
import { SocialPublishPanel } from './social-publish-panel';
import { MediaPicker } from '../media/media-picker';
import { NO_HOME } from '../places/property-scope';
import { ChangeTemplateButton } from '../templates/change-template-button';

const EmailVisualEditor = lazy(() => import('./email-visual-editor'));

type Section = 'edit' | 'ai' | 'history' | 'publish';

interface Baseline {
  subject: string;
  creative: MarketingCreative;
  revision: number;
}

const QUICK_ASKS = {
  common: ['shorter', 'warmer', 'formal', 'urgency', 'offer', 'english'],
  email: ['subjectLine'],
  social: ['hook', 'emoji', 'hashtags'],
} as const;

function baselineOf(asset: GeneratedContent): Baseline {
  return { subject: asset.subject, creative: creativeOf(asset.content, asset.body), revision: asset.revision ?? 0 };
}

function Counter({ value, max }: { value: number; max: number }) {
  return <span className={cn('text-xs tabular-nums', value > max ? 'font-semibold text-destructive' : 'text-foreground/60')}>{value}/{max}</span>;
}

function FieldRow({ id, label, value, max, hint, children }: { id: string; label: string; value: string; max: number; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <Counter value={value.length} max={max} />
      </div>
      {children}
      {hint ? <p className="text-xs text-foreground/65">{hint}</p> : null}
    </div>
  );
}

interface ContentStudioProps {
  assetId: string;
  propertyName?: string;
  onSaved?: (asset: GeneratedContent) => void;
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
  // Inside a dialog the studio fills it: the fields and the preview scroll, the save bar stays below them and never covers a field.
  fill?: boolean;
}

export function ContentStudio({ assetId, propertyName, onSaved, onDirtyChange, className, fill = false }: ContentStudioProps) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const { flags, aiAccess } = useFeatureFlags();
  const direct = useDirectPublishingOnly();
  const assets = useQuery({ queryKey: assetQueryKey, queryFn: marketingStudioApi.assets });
  const listed = assets.data?.find((item) => item.id === assetId);
  // The list holds the newest 200 and may predate this content (a new one, an older one opened from the approvals): it is read by its own link then.
  const single = useQuery({
    queryKey: singleAssetQueryKey(assetId),
    queryFn: () => contentStudioApi.asset(assetId),
    enabled: assets.isSuccess && !listed && !assets.isFetching,
    retry: false,
  });
  const asset = listed ?? single.data;
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [subject, setSubject] = useState('');
  const [creative, setCreative] = useState<MarketingCreative>(() => creativeOf(null, ''));
  const location = useLocation();
  const [section, setSection] = useState<Section>(() => ((location.state as MetaReturnState | null)?.metaPublish !== undefined ? 'publish' : 'edit'));
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [instruction, setInstruction] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [visual, setVisual] = useState(false);
  const [editorSeed, setEditorSeed] = useState(0);

  const load = (next: GeneratedContent) => {
    const fresh = baselineOf(next);
    setBaseline(fresh);
    setSubject(fresh.subject);
    setCreative(fresh.creative);
    setVisual(fresh.creative.html !== null);
    setEditorSeed((seed) => seed + 1);
    client.setQueryData<GeneratedContent[]>(assetQueryKey, (list) => list?.map((item) => (item.id === next.id ? next : item)));
    if (client.getQueryData(singleAssetQueryKey(next.id))) client.setQueryData(singleAssetQueryKey(next.id), next);
    void client.invalidateQueries({ queryKey: revisionsQueryKey(next.id) });
  };

  if (asset && baseline === null) {
    const fresh = baselineOf(asset);
    setBaseline(fresh);
    setSubject(fresh.subject);
    setCreative(fresh.creative);
    setVisual(fresh.creative.html !== null);
    if (isSocialChannel(asset.channel)) setPlatform(asset.channel);
  }

  const dirty = baseline !== null && (subject !== baseline.subject || !sameCreative(creative, baseline.creative));
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const channel = asset?.channel ?? 'email';
  const email = isEmailChannel(channel);
  const social = isSocialChannel(channel);
  const media = useQuery({
    queryKey: ['marketing-studio-media', asset?.propertyId ?? asset?.subjectKind ?? 'all'],
    queryFn: () => contentStudioApi.media(asset?.propertyId ?? null, asset?.subjectKind),
    enabled: asset !== undefined && (Boolean(asset.propertyId) || flags.marketingAllHomes),
    staleTime: 5 * 60 * 1000,
  });
  const revisions = useQuery({ queryKey: revisionsQueryKey(assetId), queryFn: () => contentStudioApi.revisions(assetId), enabled: section === 'history' });

  const draft = useDebouncedValue(useMemo(() => ({ subject, creative }), [subject, creative]), 450);
  const preview = useQuery({
    queryKey: ['marketing-email-preview', assetId, JSON.stringify(draft)],
    queryFn: () => contentStudioApi.emailPreview(assetId, draft.subject, draft.creative),
    enabled: email && baseline !== null && draft.subject.trim() !== '',
    placeholderData: keepPreviousData,
    retry: false,
  });

  const save = useMutation({
    mutationFn: () => contentStudioApi.update(assetId, subject, creative, baseline?.revision),
    onSuccess: (next) => {
      load(next);
      onSaved?.(next);
      toast.success(t('marketingHub.studio.saved', { number: next.revision }));
    },
  });
  const refine = useMutation({
    mutationFn: (ask: string) => contentStudioApi.refine(assetId, ask, subject, creative, baseline?.revision),
    onSuccess: (next) => {
      load(next);
      onSaved?.(next);
      setInstruction('');
      toast.success(t('marketingHub.studio.ai.done', { number: next.revision }));
    },
  });
  const restore = useMutation({
    mutationFn: (number: number) => contentStudioApi.restore(assetId, number),
    onSuccess: (next) => {
      load(next);
      onSaved?.(next);
      toast.success(t('marketingHub.studio.history.restored', { number: next.revision }));
    },
  });
  const reload = async () => {
    const list = await assets.refetch();
    const fresh = list.data?.find((item) => item.id === assetId) ?? (listed ? undefined : (await single.refetch()).data);
    if (fresh) load(fresh);
    save.reset();
    refine.reset();
  };
  const templateApplied = async () => {
    const next = await contentStudioApi.asset(assetId);
    load(next);
    onSaved?.(next);
    toast.success(t('marketingHub.studio.saved', { number: next.revision }));
  };

  if (assets.isPending) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (assets.isError) return <Alert variant="danger">{marketingErrorText(assets.error, t)}</Alert>;
  if (!asset && (single.isPending || assets.isFetching)) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (!asset) return <Alert variant="warning">{t('marketingHub.studio.missing')}</Alert>;
  if (!asset || !baseline) return <Skeleton className="h-96 w-full rounded-2xl" />;

  const patch = (change: Partial<MarketingCreative>) => setCreative((current) => ({ ...current, ...change }));
  const photos = creative.mediaUrls ?? [];
  const tags = creative.hashtags ?? [];
  const issues = issuesOf(channel, subject, creative);
  const busy = save.isPending || refine.isPending || restore.isPending;
  const failure = save.error ?? refine.error ?? restore.error;
  const conflict = failure !== null && getHttpStatus(failure) === 409;
  const sender = propertyName ?? t('marketingHub.studio.preview.sender');

  const addTags = (value: string) => {
    const next = value.split(/[\s,]+/).map(normalizeHashtag).filter(Boolean);
    if (next.length === 0) return;
    const merged = [...tags];
    for (const tag of next) if (!merged.some((item) => item.toLowerCase() === tag.toLowerCase())) merged.push(tag);
    patch({ hashtags: merged });
    setTagDraft('');
  };
  const togglePhoto = (url: string) => {
    if (photos.includes(url)) patch({ mediaUrls: photos.filter((item) => item !== url) });
    else if (email) patch({ mediaUrls: [url] });
    else if (photos.length < mediaMax(channel)) patch({ mediaUrls: [...photos, url] });
  };
  const startVisual = () => {
    const seed = (creative.headline ? `<h1>${paragraphsHtml(creative.headline).replace(/^<p>|<\/p>$/g, '')}</h1>` : '') + paragraphsHtml(creative.body);
    patch({ html: seed || '<p></p>' });
    setVisual(true);
    setEditorSeed((value) => value + 1);
  };
  const stopVisual = () => {
    patch({ html: null });
    setVisual(false);
  };

  const sections = [
    { value: 'edit' as const, label: t('marketingHub.studio.sections.edit'), icon: PenLine, testId: 'studio-section-edit' },
    ...(direct || aiAccess === false ? [] : [{ value: 'ai' as const, label: t('marketingHub.studio.sections.ai'), icon: Sparkles, testId: 'studio-section-ai' }]),
    { value: 'history' as const, label: t('marketingHub.studio.sections.history'), icon: History, testId: 'studio-section-history' },
    ...(social && flags.marketingSocialPublishing
      ? [{ value: 'publish' as const, label: t('marketingHub.studio.sections.publish'), icon: Send, testId: 'studio-section-publish' }]
      : []),
  ];
  const quickAsks = [...QUICK_ASKS.common, ...(email ? QUICK_ASKS.email : QUICK_ASKS.social)];

  const saveBar = (
    <div
      className={cn('flex flex-wrap items-center gap-2 border-t bg-background/95 py-3', fill ? 'shrink-0' : 'mt-auto')}
      data-testid="studio-save-bar"
    >
      <span className="mr-auto text-sm text-foreground/70" role="status" data-testid="studio-state">
        {dirty ? t('marketingHub.studio.unsaved') : t('marketingHub.studio.savedVersion', { number: baseline.revision })}
      </span>
      <Button type="button" variant="ghost" disabled={!dirty || busy} onClick={() => load(asset)} data-testid="studio-discard">
        {t('marketingHub.studio.discard')}
      </Button>
      <Button type="button" disabled={!dirty || busy} loading={save.isPending} onClick={() => save.mutate()} data-testid="studio-save">
        {t('marketingHub.studio.save')}
      </Button>
    </div>
  );

  const grid = (
    <div
      className={cn('grid min-h-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]', fill ? 'flex-1 overflow-y-auto overscroll-contain pb-2' : className)}
      data-testid={fill ? 'studio-scroll' : 'content-studio'}
    >
      <div className="flex min-h-0 flex-col gap-4">
        <Segmented label={t('marketingHub.studio.sections.label')} value={section} onValueChange={setSection} options={sections} />

        {section === 'edit' ? (
          <div className="space-y-4" data-testid="studio-edit">
            {email && flags.marketingEmailTemplates ? (
              <ChangeTemplateButton
                assetId={assetId}
                baseRevision={baseline.revision}
                event={asset.sourceEvent}
                senderName={sender}
                disabled={dirty || busy}
                onApplied={() => void templateApplied().catch(() => void reload())}
              />
            ) : null}
            <FieldRow id="studio-subject" label={t(email ? 'marketingHub.studio.edit.subject' : 'marketingHub.studio.edit.internalTitle')} value={subject} max={SUBJECT_MAX} hint={email ? undefined : t('marketingHub.studio.edit.internalTitleHint')}>
              <Input id="studio-subject" value={subject} onChange={(event) => setSubject(event.target.value)} data-testid="studio-subject" />
            </FieldRow>
            {email ? (
              <FieldRow id="studio-preheader" label={t('marketingHub.studio.edit.preheader')} value={creative.preheader} max={PREHEADER_MAX} hint={t('marketingHub.studio.edit.preheaderHint')}>
                <Input id="studio-preheader" value={creative.preheader} onChange={(event) => patch({ preheader: event.target.value })} data-testid="studio-preheader" />
              </FieldRow>
            ) : null}
            {!visual ? (
              <FieldRow id="studio-headline" label={t(email ? 'marketingHub.studio.edit.headline' : 'marketingHub.studio.edit.hook')} value={creative.headline} max={HEADLINE_MAX}>
                <Input id="studio-headline" value={creative.headline} onChange={(event) => patch({ headline: event.target.value })} data-testid="studio-headline" />
              </FieldRow>
            ) : null}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor={visual ? undefined : 'studio-body'}>{t('marketingHub.studio.edit.body')}</Label>
                {email ? (
                  <Segmented
                    label={t('marketingHub.studio.edit.mode')}
                    value={visual ? 'visual' : 'text'}
                    onValueChange={(mode) => (mode === 'visual' ? startVisual() : stopVisual())}
                    options={[
                      { value: 'text', label: t('marketingHub.studio.edit.textMode'), testId: 'studio-mode-text' },
                      { value: 'visual', label: t('marketingHub.studio.edit.visualMode'), testId: 'studio-mode-visual' },
                    ]}
                  />
                ) : (
                  <Counter value={caption(creative).length} max={captionMax(channel)} />
                )}
              </div>
              {visual ? (
                <>
                  <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
                    <EmailVisualEditor
                      key={editorSeed}
                      initialHtml={creative.html ?? ''}
                      onChange={({ html, text }) => patch({ html, body: text })}
                    />
                  </Suspense>
                  <p className="text-xs text-foreground/65">{t('marketingHub.studio.edit.visualHint')}</p>
                </>
              ) : (
                <Textarea id="studio-body" rows={social ? 8 : 10} value={creative.body} onChange={(event) => patch({ body: event.target.value })} data-testid="studio-body" />
              )}
            </div>

            <FieldRow
              id="studio-cta"
              label={t(email ? 'marketingHub.studio.edit.button' : 'marketingHub.studio.edit.closing')}
              value={creative.callToAction}
              max={CTA_MAX}
              hint={email ? t('marketingHub.studio.edit.buttonHint') : undefined}
            >
              <Input id="studio-cta" value={creative.callToAction} onChange={(event) => patch({ callToAction: event.target.value })} data-testid="studio-cta" />
            </FieldRow>

            {social ? (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="studio-hashtag">{t('marketingHub.studio.edit.hashtags')}</Label>
                  <Counter value={tags.length} max={hashtagsMax(channel)} />
                </div>
                {tags.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5" aria-label={t('marketingHub.studio.edit.hashtags')}>
                    {tags.map((tag) => (
                      <li key={tag}>
                        <button
                          type="button"
                          onClick={() => patch({ hashtags: tags.filter((item) => item !== tag) })}
                          className="inline-flex min-h-8 items-center gap-1 rounded-full bg-primary-soft px-2.5 text-sm text-primary-text hover:bg-primary-soft/70"
                          aria-label={t('marketingHub.studio.edit.removeHashtag', { tag })}
                        >
                          #{tag}
                          <X aria-hidden="true" className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Input
                  id="studio-hashtag"
                  value={tagDraft}
                  placeholder={t('marketingHub.studio.edit.hashtagPlaceholder')}
                  onChange={(event) => setTagDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ',') {
                      event.preventDefault();
                      addTags(tagDraft);
                    }
                  }}
                  onBlur={() => addTags(tagDraft)}
                  data-testid="studio-hashtag"
                />
              </div>
            ) : null}

            <fieldset className="space-y-2">
              <legend className="flex w-full items-baseline justify-between gap-2 text-sm font-medium">
                <span>{t(email ? 'marketingHub.studio.edit.cover' : 'marketingHub.studio.edit.photos')}</span>
                <Counter value={photos.length} max={mediaMax(channel)} />
              </legend>
              <MediaPicker
                homePhotos={media.data}
                homePhotosLoading={media.isPending}
                selected={photos}
                onToggle={togglePhoto}
                propertyId={asset.propertyId ?? null}
                noHome={asset.subjectKind === NO_HOME}
              />
            </fieldset>
          </div>
        ) : null}

        {aiAccess !== false && section === 'ai' ? (
          <div className="space-y-4" data-testid="studio-ai">
            <p className="flex items-start gap-2 rounded-xl bg-primary-soft/70 p-3 text-sm">
              <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-text" />
              {t('marketingHub.studio.ai.intro')}
            </p>
            <div className="flex flex-wrap gap-2">
              {quickAsks.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => refine.mutate(t(`marketingHub.studio.ai.quick.${key}Ask`))}
                  className="min-h-9 rounded-full bg-card px-3.5 text-sm font-medium ring-1 ring-inset ring-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 pointer-coarse:min-h-11"
                  data-testid={`studio-ask-${key}`}
                >
                  {t(`marketingHub.studio.ai.quick.${key}`)}
                </button>
              ))}
            </div>
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (instruction.trim()) refine.mutate(instruction.trim());
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="studio-instruction">{t('marketingHub.studio.ai.label')}</Label>
                <Counter value={instruction.length} max={INSTRUCTION_MAX} />
              </div>
              <Textarea
                id="studio-instruction"
                rows={4}
                maxLength={INSTRUCTION_MAX}
                value={instruction}
                placeholder={t(email ? 'marketingHub.studio.ai.placeholderEmail' : 'marketingHub.studio.ai.placeholderSocial')}
                onChange={(event) => setInstruction(event.target.value)}
                data-testid="studio-instruction"
              />
              <Button type="submit" loading={refine.isPending} disabled={busy || !instruction.trim()} data-testid="studio-refine">
                <Sparkles aria-hidden="true" className="size-4" />
                {t(refine.isPending ? 'marketingHub.studio.ai.working' : 'marketingHub.studio.ai.apply')}
              </Button>
            </form>
          </div>
        ) : null}

        {section === 'history' ? (
          <div className="space-y-3" data-testid="studio-history">
            <p className="text-sm text-foreground/75">{t('marketingHub.studio.history.intro')}</p>
            {revisions.isPending ? <Skeleton className="h-32 w-full rounded-xl" /> : null}
            {revisions.isError ? <Alert variant="danger">{marketingErrorText(revisions.error, t)}</Alert> : null}
            <ol className="space-y-2">
              {revisions.data?.map((revision: AssetRevision) => (
                <li key={revision.number} className="space-y-1 rounded-xl p-3 ring-1 ring-inset ring-border" data-testid="studio-revision">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{t('marketingHub.studio.history.version', { number: revision.number })}</span>
                    <Badge variant={revision.source === 'manual' ? 'outline' : 'secondary'}>{revision.source === 'template' ? t('marketingTemplates.history.source') : t(`marketingHub.studio.history.source.${revision.source}`)}</Badge>
                    <span className="text-xs text-foreground/60">
                      {new Date(revision.createdAt).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                    {revision.number === baseline.revision ? (
                      <Badge variant="success" className="ml-auto">{t('marketingHub.studio.history.current')}</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="ml-auto"
                        disabled={busy || dirty}
                        onClick={() => restore.mutate(revision.number)}
                        data-testid={`studio-restore-${revision.number}`}
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                        {t('marketingHub.studio.history.restore')}
                      </Button>
                    )}
                  </div>
                  {revision.instruction ? <p className="text-sm italic text-foreground/75">{t('marketingHub.studio.history.instruction', { text: revision.instruction })}</p> : null}
                  <p className="line-clamp-2 text-sm text-foreground/80">{revision.content.headline || revision.subject}</p>
                </li>
              ))}
            </ol>
            {dirty ? <p className="text-sm text-foreground/75">{t('marketingHub.studio.history.saveFirst')}</p> : null}
          </div>
        ) : null}

        {section === 'publish' && social ? <SocialPublishPanel asset={asset} subject={subject} creative={creative} dirty={dirty} /> : null}

        {failure ? (
          <Alert
            variant="danger"
            action={
              conflict ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
                  {t('marketingHub.studio.reload')}
                </Button>
              ) : undefined
            }
          >
            {marketingErrorText(failure, t)}
          </Alert>
        ) : null}

        {issues.length > 0 && section === 'edit' ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-destructive" data-testid="studio-issues">
            {issues.map((issue) => (
              <li key={issue}>{t(`marketingHub.studio.issues.${issue}`)}</li>
            ))}
          </ul>
        ) : null}

        {fill ? null : saveBar}
      </div>

      <div className="min-w-0 space-y-3 rounded-2xl bg-muted/40 p-3 sm:p-4" data-testid="studio-preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t('marketingHub.studio.preview.title')}</h3>
          {email ? (
            <Segmented
              label={t('marketingHub.studio.preview.device')}
              value={device}
              onValueChange={setDevice}
              options={[
                { value: 'desktop', label: t('marketingHub.studio.preview.desktop'), icon: Monitor },
                { value: 'mobile', label: t('marketingHub.studio.preview.mobile'), icon: Smartphone },
              ]}
            />
          ) : (
            <Segmented
              label={t('marketingHub.studio.preview.network')}
              value={platform}
              onValueChange={setPlatform}
              options={(['instagram', 'facebook', 'linkedin'] as const).map((value) => ({
                value,
                label: t(`marketingStudio.channels.${value}`),
                testId: `studio-preview-${value}`,
              }))}
            />
          )}
        </div>
        {email ? (
          <>
            {preview.isError ? <Alert variant="warning">{t('marketingHub.studio.preview.stale', { reason: marketingErrorText(preview.error, t) })}</Alert> : null}
            <EmailRenderPreview rendered={preview.data} senderName={sender} device={device} loading={preview.isPending} stale={preview.isFetching || preview.isError} />
            <SenderNotice />
          </>
        ) : (
          <>
            <SocialPostPreview platform={platform} creative={creative} accountName={sender} />
            <p className="text-center text-xs text-foreground/65">{t('marketingHub.studio.preview.socialNote')}</p>
          </>
        )}
      </div>
    </div>
  );

  return fill ? (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)} data-testid="content-studio">
      {grid}
      {saveBar}
    </div>
  ) : (
    grid
  );
}

interface ContentStudioDialogProps {
  assetId: string | null;
  propertyName?: string;
  notice?: string;
  onOpenChange: (open: boolean) => void;
  onSaved?: (asset: GeneratedContent) => void;
}

export function ContentStudioDialog({ assetId, propertyName, notice, onOpenChange, onSaved }: ContentStudioDialogProps) {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const close = (open: boolean) => {
    if (open) return;
    if (dirty && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    setConfirmClose(false);
    setDirty(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={assetId !== null} onOpenChange={close}>
      <DialogContent sheetOnPhone={false} className="flex h-[96dvh] w-[98vw] max-w-[110rem] flex-col gap-3 overflow-hidden p-4 sm:p-6" data-testid="studio-dialog">
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>{t('marketingHub.studio.title')}</DialogTitle>
          <DialogDescription>{t('marketingHub.studio.description')}</DialogDescription>
        </DialogHeader>
        {confirmClose ? (
          <Alert
            className="shrink-0"
            variant="warning"
            action={
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setConfirmClose(false)}>
                  {t('marketingHub.studio.keepEditing')}
                </Button>
                <Button type="button" size="sm" variant="danger-outline" onClick={() => close(false)} data-testid="studio-close-anyway">
                  {t('marketingHub.studio.closeAnyway')}
                </Button>
              </div>
            }
          >
            {t('marketingHub.studio.unsavedClose')}
          </Alert>
        ) : null}
        {notice ? (
          <Alert variant="info" className="shrink-0" data-testid="studio-notice">
            {notice}
          </Alert>
        ) : null}
        {assetId ? <ContentStudio assetId={assetId} propertyName={propertyName} onSaved={onSaved} onDirtyChange={setDirty} fill /> : null}
      </DialogContent>
    </Dialog>
  );
}
