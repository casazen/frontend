import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Globe2, Home, Lightbulb, Send, Sparkles, UsersRound, X, type LucideIcon } from 'lucide-react';
import { assetQueryKey, marketingStudioApi, type LocalEvent, type SocialAdChannel } from '@/api/marketing-studio.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { channelKind } from '@/features/marketing/channel-kind';
import { EventFinder } from '@/features/marketing/event-finder';
import { replaceManualEvent, type ManualEvent } from '@/features/marketing/manual-event';
import { marketingErrorText } from '@/features/marketing/marketing-error';
import { PropertyChoice } from '@/features/marketing/property-choice';
import { propertyOption } from '@/features/marketing/property-options';
import { SocialChannelPicker } from '@/features/marketing/social-channel-picker';
import { isSocialChannel } from '@/features/marketing/studio/channel-rules';
import { ContentStudioDialog } from '@/features/marketing/studio/content-studio';
import { SocialPostPreview } from '@/features/marketing/studio/social-post-preview';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { refreshSegmentList, useSegments } from '@/queries/campaigns';
import { useProperties } from '@/queries/use-properties';
import { CampaignAssets } from './CampaignAssets';

const LIBRARY_KINDS = ['social', 'ads'] as const;

function Section({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-text">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 space-y-0.5 pt-1.5">
          <h3 className="font-semibold leading-snug">{title}</h3>
          {hint ? <p className="text-sm text-foreground/70">{hint}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

interface AudienceChipsProps {
  segments: ReturnType<typeof useSegments>;
  value: string;
  onChange: (segmentId: string) => void;
}

function AudienceChips({ segments, value, onChange }: AudienceChipsProps) {
  const { t } = useTranslation();
  const name = useId();
  if (segments.isPending) {
    return (
      <div role="status" className="flex flex-wrap gap-2">
        <span className="sr-only">{t('campaigns.loading')}</span>
        <Skeleton className="h-10 w-28 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
    );
  }
  const options = [
    { id: '', name: t('marketingStudio.socialEditor.groupAnyone'), icon: Globe2 },
    ...(segments.data ?? []).map((segment) => ({ id: segment.id, name: segment.name, icon: UsersRound })),
  ];
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{t('marketingStudio.socialEditor.groupTitle')}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.id || 'anyone'}
            className={cn(
              'inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-full border bg-background px-3.5 text-sm font-medium transition-colors hover:bg-muted/60 pointer-coarse:min-h-11',
              'has-checked:border-foreground has-checked:bg-foreground has-checked:text-background',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
            )}
            data-testid={`social-group-${option.id || 'anyone'}`}
          >
            <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="sr-only" />
            <option.icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{option.name}</span>
          </label>
        ))}
      </div>
      {segments.isError ? <Alert variant="danger" className="mt-2">{marketingErrorText(segments.error, t)}</Alert> : null}
    </fieldset>
  );
}

// A post or an advert is public: the group of guests is only a hint for the tone, so it is optional and nobody is counted as a recipient.
export function CampaignEditor({ onSaved, title }: { onSaved: () => void; title?: string }) {
  const { t } = useTranslation();
  const missingId = useId();
  const client = useQueryClient();
  const { flags } = useFeatureFlags();
  const properties = useProperties({ mode: 'short' });
  const [channel, setChannel] = useState<SocialAdChannel>('instagram');
  const [chosenProperty, setChosenProperty] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [brief, setBrief] = useState('');
  const [event, setEvent] = useState<LocalEvent | null>(null);
  const [manualEvent, setManualEvent] = useState<ManualEvent | null>(null);
  const [eventName, setEventName] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const segments = useSegments();

  const propertyOptions = useMemo(() => (properties.data ?? []).map(propertyOption), [properties.data]);
  const propertyId = chosenProperty || (propertyOptions.length === 1 ? propertyOptions[0].id : '');
  const propertyName = propertyOptions.find((option) => option.id === propertyId)?.name;
  // A group deleted meanwhile (in another tab) disappears from the list: the post is then written for everyone, not refused.
  const groupId = segmentId && segments.data?.some((segment) => segment.id === segmentId) ? segmentId : '';

  const generate = useMutation({
    mutationFn: () =>
      marketingStudioApi.generate({
        propertyId,
        channel,
        brief: brief.trim() || eventName,
        ...(groupId ? { segmentId: groupId } : {}),
        eventName: eventName || undefined,
        sourceEvent: event ?? undefined,
      }),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: assetQueryKey });
      // A group counts the contents written for it, and a group in use cannot be deleted.
      if (result.segmentId) void refreshSegmentList(client);
      if (flags.marketingContentStudio && result.content) setStudioOpen(true);
    },
    onError: () => {
      if (groupId) void refreshSegmentList(client);
    },
  });
  const result = generate.data;
  const studio = flags.marketingContentStudio && Boolean(result?.content);
  const busy = generate.isPending;
  const missing = !propertyId ? 'missingProperty' : !brief.trim() && !eventName ? 'missingBrief' : null;
  const ad = channelKind(channel) === 'ads';

  const chooseEvent = (found: LocalEvent | null, manual: ManualEvent | null) => {
    if (manualEvent || manual) setBrief((current) => replaceManualEvent(current, manualEvent, manual));
    setEvent(found);
    setManualEvent(manual);
    setEventName(found?.name ?? manual?.name ?? '');
    generate.reset();
  };
  const clearEvent = () => chooseEvent(null, null);

  return (
    <div className="space-y-7" data-testid="social-editor">
      {title ? <h2 className="text-xl font-semibold">{title}</h2> : null}

      <fieldset disabled={busy} className="m-0 min-w-0 space-y-7 border-0 p-0">
        <Section icon={Send} title={t('marketingStudio.socialEditor.channelTitle')}>
          <SocialChannelPicker
            value={channel}
            onChange={(next) => {
              setChannel(next);
              generate.reset();
            }}
          />
        </Section>

        <Section icon={Home} title={t('marketingStudio.socialEditor.propertyTitle')}>
          {properties.isPending ? (
            <Skeleton className="h-36 w-full rounded-xl" />
          ) : properties.isError ? (
            <Alert variant="danger">{marketingErrorText(properties.error, t)}</Alert>
          ) : propertyOptions.length === 0 ? (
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
            <PropertyChoice
              legend={t('marketingStudio.socialEditor.propertyTitle')}
              name="social-property"
              options={propertyOptions}
              value={propertyId}
              minCardWidth={11}
              onChange={(id) => {
                if (id === propertyId) return;
                setChosenProperty(id);
                clearEvent();
              }}
              testIdPrefix="social-property"
            />
          )}
        </Section>

        <Section icon={UsersRound} title={t('marketingStudio.socialEditor.groupTitle')} hint={t('marketingStudio.socialEditor.groupHint')}>
          <AudienceChips
            segments={segments}
            value={groupId}
            onChange={(id) => {
              setSegmentId(id);
              generate.reset();
            }}
          />
        </Section>
      </fieldset>

      <EventFinder
        key={propertyId}
        propertyId={propertyId}
        selected={event}
        manual={manualEvent}
        disabled={busy}
        onSelect={(found) => chooseEvent(found, null)}
        onManual={(manual) => chooseEvent(null, manual)}
      />

      <Section icon={Lightbulb} title={t('marketingStudio.socialEditor.briefTitle')} hint={t('marketingStudio.socialEditor.briefHint')}>
        {eventName ? (
          <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-info-soft py-1 pl-3 pr-1 text-sm font-medium text-info-foreground" data-testid="social-event-chosen">
            <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{t('marketingStudio.socialEditor.eventChosen', { name: eventName })}</span>
            <button
              type="button"
              onClick={clearEvent}
              disabled={busy}
              aria-label={t('marketingStudio.socialEditor.removeEvent')}
              className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-info-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </p>
        ) : null}
        <Textarea
          aria-label={t('marketingStudio.socialEditor.briefTitle')}
          rows={4}
          maxLength={2000}
          value={brief}
          disabled={busy}
          placeholder={t('marketingStudio.socialEditor.briefPlaceholder')}
          onChange={(change) => setBrief(change.target.value)}
          data-testid="social-brief"
        />
      </Section>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="lg" onClick={() => generate.mutate()} loading={busy} disabled={missing !== null} aria-describedby={missing ? missingId : undefined} data-testid="social-generate">
            <Sparkles aria-hidden="true" className="size-4" />
            {busy ? t('marketingStudio.socialEditor.generating') : t(ad ? 'marketingStudio.socialEditor.generateAd' : 'marketingStudio.socialEditor.generatePost')}
          </Button>
          {missing ? (
            <p id={missingId} className="text-sm text-foreground/70">
              {t(`marketingStudio.socialEditor.${missing}`)}
            </p>
          ) : null}
        </div>

        {busy ? (
          <div role="status" className="space-y-3 rounded-2xl bg-primary-soft/60 p-4" data-testid="social-generating">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary-text motion-safe:animate-pulse" />
              {t('marketingStudio.socialEditor.generatingHint')}
            </p>
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : null}

        {generate.isError ? <Alert variant="danger">{marketingErrorText(generate.error, t)}</Alert> : null}

        {result && !busy ? (
          <div className="space-y-4" data-testid="social-result">
            <Alert
              variant="success"
              title={t('marketingStudio.socialEditor.readyTitle')}
              action={
                <>
                  {studio ? (
                    <Button type="button" size="sm" onClick={() => setStudioOpen(true)} data-testid="editor-open-studio">
                      <Sparkles aria-hidden="true" className="size-4" />
                      {t('marketingHub.studio.open')}
                    </Button>
                  ) : null}
                  <Button type="button" size="sm" variant="outline" onClick={onSaved} data-testid="social-open-library">
                    {t('marketingStudio.socialEditor.openLibrary')}
                  </Button>
                </>
              }
            >
              {t('marketingStudio.socialEditor.readyText')}
            </Alert>
            {result.content && isSocialChannel(result.channel) ? (
              <SocialPostPreview
                platform={result.channel}
                creative={{ ...result.content, hashtags: result.content.hashtags ?? [], mediaUrls: result.content.mediaUrls ?? [] }}
                accountName={propertyName ?? t('marketingHub.studio.preview.sender')}
              />
            ) : (
              <div className="space-y-2 rounded-2xl bg-muted/50 p-4">
                <p className="break-words font-semibold">{result.subject}</p>
                <p className="whitespace-pre-wrap break-words text-sm">{result.body}</p>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="border-t pt-6">
        <CampaignAssets kinds={LIBRARY_KINDS} />
      </div>

      {studio && result ? (
        <ContentStudioDialog assetId={studioOpen ? result.id : null} propertyName={propertyName} onOpenChange={setStudioOpen} />
      ) : null}
    </div>
  );
}
