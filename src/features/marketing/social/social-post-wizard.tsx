import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, Copy, PenLine, Share2, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  approveAsset,
  assetQueryKey,
  contentStudioApi,
  marketingStudioApi,
  type GeneratedContent,
  type LocalEvent,
  type MarketingCreative,
  type SocialAdChannel,
} from '@/api/marketing-studio.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useProperties } from '@/queries/use-properties';
import { channelKind } from '../channel-kind';
import { EventFinder } from '../event-finder';
import { LayerWizard } from '../layer-wizard';
import { replaceManualEvent, type ManualEvent } from '../manual-event';
import { marketingErrorText } from '../marketing-error';
import { META_SOCIAL_PAGE_PATH } from '../meta/meta-callback';
import { MediaPicker } from '../media/media-picker';
import { PropertyScopePicker } from '../places/property-scope-picker';
import { apiPropertyId, apiSubject, isAllHomes, isNoHome, useAllHomesAllowed, useNoHomeAllowed } from '../places/property-scope';
import { propertyOption } from '../property-options';
import { SocialChannelPicker } from '../social-channel-picker';
import { isSocialChannel, mediaMax } from '../studio/channel-rules';
import { ContentStudioDialog } from '../studio/content-studio';
import { SocialPostPreview } from '../studio/social-post-preview';
import { SocialPublishPanel } from '../studio/social-publish-panel';
import { publicCopy } from './public-copy';
import { useDirectPublishingOnly } from './use-direct-publishing';

export type SocialWizardKind = 'post' | 'ad';

const STEPS = ['where', 'topic', 'preview', 'publish'] as const;
type Step = (typeof STEPS)[number];

interface SocialPostWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind?: SocialWizardKind;
  // Called once the content exists, so the page behind can show it.
  onCreated?: (asset: GeneratedContent) => void;
}

const normalized = (content: MarketingCreative): MarketingCreative => ({
  ...content,
  hashtags: content.hashtags ?? [],
  mediaUrls: content.mediaUrls ?? [],
});

export function SocialPostWizard({ open, onOpenChange, initialKind = 'post', onCreated }: SocialPostWizardProps) {
  return open ? <WizardBody initialKind={initialKind} onOpenChange={onOpenChange} onCreated={onCreated} /> : null;
}

function WizardBody({ initialKind, onOpenChange, onCreated }: { initialKind: SocialWizardKind } & Omit<SocialPostWizardProps, 'open' | 'initialKind'>) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { flags } = useFeatureFlags();
  const direct = useDirectPublishingOnly();
  const properties = useProperties({ mode: 'short' });
  const options = useMemo(() => (properties.data ?? []).map(propertyOption), [properties.data]);
  const allowAll = useAllHomesAllowed(options.length);
  const allowNoHome = useNoHomeAllowed(options.length);
  const [step, setStep] = useState<Step>('where');
  const [channel, setChannel] = useState<SocialAdChannel>(!direct && initialKind === 'ad' ? 'meta-ads' : 'instagram');
  const [chosenPlace, setPlace] = useState('');
  const place = chosenPlace || (options.length === 1 ? options[0].id : '');
  const [brief, setBrief] = useState('');
  const [event, setEvent] = useState<LocalEvent | null>(null);
  const [manualEvent, setManualEvent] = useState<ManualEvent | null>(null);
  const [asset, setAsset] = useState<GeneratedContent | null>(null);
  const [photos, setPhotos] = useState<string[] | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const eventName = event?.name ?? manualEvent?.name ?? '';
  const ad = channelKind(channel) === 'ads';
  const social = isSocialChannel(channel);
  const propertyName = options.find((option) => option.id === place)?.name ?? t('marketingHub.studio.preview.sender');

  const media = useQuery({
    queryKey: ['marketing-studio-media', apiPropertyId(place) ?? apiSubject(place) ?? 'all'],
    queryFn: () => contentStudioApi.media(apiPropertyId(place), apiSubject(place)),
    enabled: step === 'preview' && social && place !== '',
  });

  const generate = useMutation({
    mutationFn: () => direct
      ? marketingStudioApi.createPost({ propertyId: apiPropertyId(place), subjectKind: apiSubject(place), channel, brief: brief.trim() })
      : marketingStudioApi.generate({
        propertyId: apiPropertyId(place),
        subjectKind: apiSubject(place),
        channel,
        brief: brief.trim() || eventName,
        eventName: eventName || undefined,
        sourceEvent: event ?? undefined,
      }),
    onSuccess: (created) => {
      setAsset(created);
      setPhotos(created.content?.mediaUrls ?? []);
      void client.invalidateQueries({ queryKey: assetQueryKey });
      onCreated?.(created);
      setStep('preview');
    },
  });

  const creative = asset?.content ? normalized({ ...asset.content, mediaUrls: photos ?? asset.content.mediaUrls }) : null;
  const photosChanged = asset?.content != null && photos !== null && photos.join('\n') !== (asset.content.mediaUrls ?? []).join('\n');
  const savePhotos = useMutation({
    mutationFn: () => contentStudioApi.update(asset!.id, asset!.subject, creative!, asset!.revision),
    onSuccess: (saved) => {
      setAsset(saved);
      setPhotos(saved.content?.mediaUrls ?? []);
      void client.invalidateQueries({ queryKey: assetQueryKey });
      setStep('publish');
    },
  });
  const copy = useMutation({
    mutationFn: async () => {
      const current = asset!.approvedAt ? asset! : { ...asset!, ...(await approveAsset(asset!.id)) };
      setAsset(current);
      await navigator.clipboard.writeText(publicCopy(current, (field) => t(`marketingSocial.copy.${field}`), creative));
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: assetQueryKey });
      toast.success(t('marketingStudio.copied'));
    },
  });

  const chooseEvent = (found: LocalEvent | null, manual: ManualEvent | null) => {
    if (manualEvent || manual) setBrief((current) => replaceManualEvent(current, manualEvent, manual));
    setEvent(found);
    setManualEvent(manual);
  };
  const togglePhoto = (url: string) => {
    const current = photos ?? [];
    if (current.includes(url)) setPhotos(current.filter((item) => item !== url));
    else if (current.length < mediaMax(channel)) setPhotos([...current, url]);
  };

  const busy = generate.isPending || savePhotos.isPending;
  const stepIndex = STEPS.indexOf(step);
  const steps = STEPS.map((id) => ({ id, label: t(`marketingSocial.wizard.steps.${id}`) }));
  const placeMissing = place === '' || (isAllHomes(place) && !allowAll) || (isNoHome(place) && !allowNoHome);
  const topicMissing = !brief.trim() && !eventName;
  const canPublish = social && flags.marketingSocialPublishing;
  // Once written, the content exists: going back to the first steps would write a second one, so the stepper only moves forward from here.
  const back = step === 'topic' ? () => setStep('where') : step === 'publish' ? () => setStep('preview') : undefined;

  const next =
    step === 'where'
      ? { label: t('marketingHub.layer.continue'), onClick: () => setStep('topic'), disabled: placeMissing }
      : step === 'topic'
        ? {
            label: t(direct ? 'marketingSocial.direct.preview' : ad ? 'marketingStudio.socialEditor.generateAd' : 'marketingStudio.socialEditor.generatePost'),
            onClick: () => generate.mutate(),
            disabled: topicMissing,
            loading: generate.isPending,
            icon: direct ? undefined : <Sparkles aria-hidden="true" className="size-4" />,
          }
        : step === 'preview'
          ? {
              label: t('marketingHub.layer.continue'),
              onClick: () => (photosChanged ? savePhotos.mutate() : setStep('publish')),
              loading: savePhotos.isPending,
            }
          : { label: t('marketingSocial.wizard.done'), onClick: () => onOpenChange(false), icon: <Check aria-hidden="true" className="size-4" /> };

  return (
    <>
      <LayerWizard
        open
        onOpenChange={onOpenChange}
        icon={Share2}
        size="wide"
        title={t(ad ? 'marketingSocial.wizard.titleAd' : 'marketingSocial.wizard.titlePost')}
        steps={steps}
        stepIndex={stepIndex}
        heading={direct && step === 'topic' ? t('marketingSocial.direct.text') : t(`marketingSocial.wizard.${step}.heading`)}
        purpose={direct && (step === 'topic' || step === 'where') ? t(`marketingSocial.direct.${step}`) : t(`marketingSocial.wizard.${step}.purpose`)}
        busy={busy}
        onBack={back}
        next={next}
        testId="social-post-wizard"
      >
        {step === 'where' ? (
          <div className="space-y-7">
            <section className="space-y-3">
              <h3 className="font-semibold">{t('marketingStudio.socialEditor.channelTitle')}</h3>
              <SocialChannelPicker value={channel} onChange={setChannel} metaOnly={direct} />
            </section>
            <section className="space-y-3">
              <h3 className="font-semibold">{t('marketingStudio.socialEditor.propertyTitle')}</h3>
              {properties.isPending ? (
                <Skeleton className="h-36 w-full rounded-xl" />
              ) : properties.isError ? (
                <Alert variant="danger">{marketingErrorText(properties.error, t)}</Alert>
              ) : options.length === 0 ? (
                <Alert
                  variant="warning"
                  action={
                    <Button asChild size="sm" variant="outline">
                      <Link to="/app/short-rent/properties">{t('marketingStudio.socialEditor.noPropertiesAction')}</Link>
                    </Button>
                  }
                >
                  {t('marketingStudio.socialEditor.noProperties')}
                </Alert>
              ) : (
                <PropertyScopePicker
                  legend={t('marketingStudio.socialEditor.propertyTitle')}
                  name="social-wizard-place"
                  options={options}
                  value={place}
                  allowAll={allowAll}
                  allowNoHome={allowNoHome}
                  minCardWidth={11}
                  testIdPrefix="social-wizard-place"
                  onChange={(choice) => {
                    if (choice === place) return;
                    setPlace(choice);
                    chooseEvent(null, null);
                  }}
                />
              )}
            </section>
          </div>
        ) : null}

        {step === 'topic' ? (
          <fieldset disabled={busy} className="m-0 min-w-0 space-y-6 border-0 p-0">
            {!direct && <EventFinder
              key={place}
              propertyId={place}
              selected={event}
              manual={manualEvent}
              disabled={busy}
              onSelect={(found) => chooseEvent(found, null)}
              onManual={(manual) => chooseEvent(null, manual)}
            />}
            <section className="space-y-3">
              <h3 className="font-semibold">{t(direct ? 'marketingSocial.direct.text' : 'marketingStudio.socialEditor.briefTitle')}</h3>
              {!direct && <p className="text-sm text-foreground/70">{t('marketingStudio.socialEditor.briefHint')}</p>}
              {eventName ? (
                <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-info-soft py-1 pl-3 pr-1 text-sm font-medium text-info-foreground" data-testid="social-wizard-event">
                  <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">{t('marketingStudio.socialEditor.eventChosen', { name: eventName })}</span>
                  <button
                    type="button"
                    onClick={() => chooseEvent(null, null)}
                    aria-label={t('marketingStudio.socialEditor.removeEvent')}
                    className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-info-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </p>
              ) : null}
              <Textarea
                aria-label={t(direct ? 'marketingSocial.direct.text' : 'marketingStudio.socialEditor.briefTitle')}
                rows={4}
                maxLength={2000}
                value={brief}
                placeholder={t(direct ? 'marketingSocial.direct.placeholder' : 'marketingStudio.socialEditor.briefPlaceholder')}
                onChange={(change) => setBrief(change.target.value)}
                data-testid="social-wizard-brief"
              />
              {topicMissing && !direct ? <p className="text-sm text-foreground/70">{t('marketingStudio.socialEditor.missingBrief')}</p> : null}
            </section>
            {generate.isPending && !direct ? (
              <div role="status" className="space-y-3 rounded-2xl bg-primary-soft/60 p-4">
                <p className="text-sm font-medium">{t('marketingStudio.socialEditor.generatingHint')}</p>
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : null}
            {generate.isError ? <Alert variant="danger">{marketingErrorText(generate.error, t)}</Alert> : null}
          </fieldset>
        ) : null}

        {step === 'preview' && asset ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" data-testid="social-wizard-preview">
            <div className="min-w-0 space-y-4">
              {social && creative ? (
                <section className="space-y-3">
                  <h3 className="font-semibold">{t('marketingSocial.wizard.preview.photos')}</h3>
                  <MediaPicker homePhotos={media.data} homePhotosLoading={media.isPending} selected={photos ?? []} onToggle={togglePhoto} propertyId={apiPropertyId(place)} noHome={isNoHome(place)} />
                </section>
              ) : (
                <div className="space-y-2 rounded-2xl bg-muted/50 p-4">
                  <p className="break-words font-semibold">{asset.content?.headline || asset.subject}</p>
                  <p className="whitespace-pre-wrap break-words text-sm">{asset.content?.body || asset.body}</p>
                </div>
              )}
              {flags.marketingContentStudio && asset.content ? (
                <Button type="button" variant="outline" onClick={() => setStudioOpen(true)} disabled={photosChanged} data-testid="social-wizard-studio">
                  <PenLine aria-hidden="true" className="size-4" />
                  {t('marketingSocial.wizard.preview.edit')}
                </Button>
              ) : null}
              {photosChanged ? <p className="text-sm text-foreground/70">{t('marketingSocial.wizard.preview.photosPending')}</p> : null}
              {savePhotos.isError ? <Alert variant="danger">{marketingErrorText(savePhotos.error, t)}</Alert> : null}
            </div>
            {social && creative ? (
              <div className="min-w-0 rounded-2xl bg-muted/40 p-3">
                <SocialPostPreview platform={channel} creative={creative} accountName={propertyName} />
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 'publish' && asset ? (
          <div className="space-y-4" data-testid="social-wizard-publish">
            {canPublish && creative ? (
              <SocialPublishPanel
                asset={asset}
                subject={asset.subject}
                creative={creative}
                dirty={false}
                initialPlatforms={[channel]}
                returnPath={`${META_SOCIAL_PAGE_PATH}?studio=${asset.id}`}
              />
            ) : (
              <Alert
                variant="info"
                title={t(ad ? 'marketingSocial.wizard.publish.adTitle' : 'marketingSocial.wizard.publish.copyTitle')}
                action={
                  <Button type="button" size="sm" onClick={() => copy.mutate()} loading={copy.isPending} data-testid="social-wizard-copy">
                    <Copy aria-hidden="true" className="size-4" />
                    {t('marketingStudio.copy')}
                  </Button>
                }
              >
                {t(ad ? 'marketingSocial.wizard.publish.adText' : 'marketingSocial.wizard.publish.copyText')}
              </Alert>
            )}
            {copy.isError ? <Alert variant="danger">{marketingErrorText(copy.error, t)}</Alert> : null}
          </div>
        ) : null}
      </LayerWizard>
      {asset ? (
        <ContentStudioDialog
          assetId={studioOpen ? asset.id : null}
          propertyName={propertyName}
          onOpenChange={setStudioOpen}
          onSaved={(saved) => {
            setAsset(saved);
            setPhotos(saved.content?.mediaUrls ?? []);
          }}
        />
      ) : null}
    </>
  );
}
