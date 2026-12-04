import { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { HouseGuide } from '@/features/guest-portal/house-guide-fields';
import { getProblemMessage } from '@/lib/api-errors';
import { useProperties } from '@/queries/use-properties';
import type { AskTopic, GuideSection } from './topics';

interface GuideDraft {
  section: GuideSection;
  text: string;
  source: 'ai' | 'property' | 'web';
}

type Step =
  | { kind: 'offer' }
  | { kind: 'declined' }
  | { kind: 'target' }
  | { kind: 'drafting'; propertyId: string }
  | { kind: 'preview'; propertyId: string; draft: GuideDraft }
  | { kind: 'rejected'; propertyId: string }
  | { kind: 'failed'; propertyId: string; message: string }
  | { kind: 'saved'; propertyId: string };

const DRAFT_TIMEOUT_MS = 60_000;
const SOURCE_KEYS = {
  ai: 'ask.draft.sourceAi',
  property: 'ask.draft.sourceProperty',
  web: 'ask.draft.sourceWeb',
} as const;

const guidePath = (propertyId: string) => `/properties/${encodeURIComponent(propertyId)}/guest-house-guide`;

export function GuideDraftFlow({
  topic,
  draft: { section, offerKey },
  propertyId,
  autoStart,
  onNavigate,
}: {
  topic: AskTopic;
  draft: NonNullable<AskTopic['draft']>;
  propertyId: string | null;
  autoStart: boolean;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const requestId = useId();
  const [step, setStep] = useState<Step>(() =>
    autoStart ? (propertyId ? { kind: 'drafting', propertyId } : { kind: 'target' }) : { kind: 'offer' },
  );
  const [request, setRequest] = useState('');
  const attempt = useRef(0);
  const run = useRef(0);
  const started = useRef(false);
  const box = useRef<HTMLElement>(null);
  const properties = useProperties({ mode: 'short' }, { enabled: step.kind !== 'offer' && step.kind !== 'declined' });
  const subject = t(topic.subjectKey);
  const nameOf = (id: string) => properties.data?.find((property) => property.id === id)?.name ?? '';

  const previewOf = step.kind === 'preview' ? step.propertyId : null;
  const current = useQuery({
    queryKey: ['ask', 'guide-section', section, previewOf],
    queryFn: () => ApiClient.get<HouseGuide>(guidePath(previewOf ?? '')),
    enabled: previewOf !== null,
    gcTime: 0,
    retry: false,
  });

  const generate = useMutation({
    mutationFn: async (input: { propertyId: string; request: string; run: number }) => {
      const draft = await ApiClient.post<GuideDraft | undefined>(
        '/ask/guide-drafts',
        { propertyId: input.propertyId, section, request: input.request || undefined, attempt: attempt.current },
        { timeout: DRAFT_TIMEOUT_MS },
      );
      if (!draft?.text?.trim()) throw new Error('empty draft');
      return draft;
    },
    onSuccess: (draft, input) => {
      if (input.run === run.current) setStep({ kind: 'preview', propertyId: input.propertyId, draft });
    },
    onError: (failure, input) => {
      if (input.run === run.current)
        setStep({ kind: 'failed', propertyId: input.propertyId, message: getProblemMessage(failure, t) ?? t('ask.draft.failed', { subject }) });
    },
  });

  const save = useMutation({
    mutationFn: async ({ propertyId: id, text }: { propertyId: string; text: string }) => {
      // Read again just before writing: the other sections may have changed since the draft was prepared, and only this one is replaced.
      const latest = await ApiClient.get<HouseGuide>(guidePath(id));
      await ApiClient.put(guidePath(id), { ...latest, [section]: text });
    },
    onSuccess: async (_, { propertyId: id }) => {
      setStep({ kind: 'saved', propertyId: id });
      await Promise.all([
        client.invalidateQueries({ queryKey: ['guest-house-guide', id] }),
        client.invalidateQueries({ queryKey: ['guest-portal-setup', id] }),
      ]);
    },
  });

  const draftFor = (id: string, hint = '') => {
    save.reset();
    setStep({ kind: 'drafting', propertyId: id });
    generate.mutate({ propertyId: id, request: hint.trim(), run: ++run.current });
  };

  useEffect(() => {
    // The button «Prepara…» asked for the draft already. The ref keeps StrictMode's second run from asking the model twice.
    if (!autoStart || !propertyId || started.current) return;
    started.current = true;
    generate.mutate({ propertyId, request: '', run: ++run.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the flow opens: the draft is asked again only by the host
  }, []);

  useEffect(() => {
    // The dialog scrolls: a new step below its edge, the draft and its buttons above all, would stay out of sight. Again once the current text is read, which makes the draft taller.
    if (step.kind !== 'offer') box.current?.scrollIntoView?.({ block: 'nearest' });
  }, [step.kind, current.isFetched]);

  const manualLink = (id: string | null) => (
    <Button asChild variant="link" className="h-auto min-h-11 justify-start whitespace-normal px-0 text-left text-primary-text">
      <Link to={topic.link(id)} onClick={onNavigate}>
        {t('ask.draft.doItMyself')}
      </Link>
    </Button>
  );

  return (
    <section ref={box} className="space-y-3 rounded-xl border bg-card p-4 text-sm" aria-live="polite" data-testid="ask-draft">
      {step.kind === 'offer' && (
        <>
          <p className="font-medium">{t(offerKey)}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" onClick={() => (propertyId ? draftFor(propertyId) : setStep({ kind: 'target' }))}>
              <Sparkles className="size-4" aria-hidden="true" />
              {t('ask.draft.yes')}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setStep({ kind: 'declined' })}>
              {t('ask.draft.no')}
            </Button>
          </div>
        </>
      )}

      {step.kind === 'declined' && <p>{t('ask.draft.declined')}</p>}

      {step.kind === 'target' && (
        <PropertyChoice
          properties={properties}
          subject={subject}
          onChoose={(id) => draftFor(id)}
        />
      )}

      {step.kind === 'drafting' && (
        <p role="status" className="flex items-center gap-2">
          <Spinner size="sm" />
          {t('ask.draft.preparing', { subject, property: nameOf(step.propertyId) || t('ask.draft.thisProperty') })}
        </p>
      )}

      {step.kind === 'preview' && (
        <>
          <p className="font-medium">
            {t('ask.draft.previewTitle', { subject, property: nameOf(step.propertyId) || t('ask.draft.thisProperty') })}
          </p>
          <div className="whitespace-pre-wrap rounded-lg border bg-surface-2 p-3 leading-relaxed" data-testid="ask-draft-text">
            {step.draft.text}
          </div>
          <p className="text-xs text-muted-foreground">{t(SOURCE_KEYS[step.draft.source] ?? SOURCE_KEYS.property)}</p>
          {current.data?.[section]?.trim() ? (
            <details className="rounded-lg border px-3 py-2">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">{t('ask.draft.replaces')}</summary>
              <p className="whitespace-pre-wrap pb-2 text-muted-foreground">{current.data[section]}</p>
            </details>
          ) : null}
          {save.isError && <p role="alert">{getProblemMessage(save.error, t) ?? t('ask.draft.saveFailed')}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="min-h-11"
              loading={save.isPending}
              disabled={save.isPending}
              onClick={() => save.mutate({ propertyId: step.propertyId, text: step.draft.text })}
            >
              <Check className="size-4" aria-hidden="true" />
              {t('ask.draft.approve')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={save.isPending}
              onClick={() => setStep({ kind: 'rejected', propertyId: step.propertyId })}
            >
              <X className="size-4" aria-hidden="true" />
              {t('ask.draft.reject')}
            </Button>
          </div>
        </>
      )}

      {(step.kind === 'rejected' || step.kind === 'failed') && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            attempt.current += 1;
            draftFor(step.propertyId, request);
          }}
        >
          {step.kind === 'failed' ? (
            <p role="alert">{step.message}</p>
          ) : (
            <p className="font-medium">{t('ask.draft.retryQuestion')}</p>
          )}
          <label htmlFor={requestId} className="block">
            {t('ask.draft.requestLabel')}
          </label>
          <Textarea
            id={requestId}
            rows={2}
            maxLength={300}
            value={request}
            placeholder={t('ask.draft.requestPlaceholder')}
            onChange={(event) => setRequest(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Button type="submit" variant="soft" className="min-h-11">
              <RotateCcw className="size-4" aria-hidden="true" />
              {t('ask.draft.retry')}
            </Button>
            {manualLink(step.propertyId)}
          </div>
        </form>
      )}

      {step.kind === 'saved' && (
        <>
          <p role="status" className="font-medium">
            {t('ask.draft.saved', { subject, property: nameOf(step.propertyId) || t('ask.draft.thisProperty') })}
          </p>
          <Button asChild variant="outline" className="min-h-11 whitespace-normal">
            <Link to={topic.link(step.propertyId)} onClick={onNavigate}>
              {t(topic.linkKey)}
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}

function PropertyChoice({
  properties,
  subject,
  onChoose,
}: {
  properties: ReturnType<typeof useProperties>;
  subject: string;
  onChoose: (id: string) => void;
}) {
  const { t } = useTranslation();
  const filterId = useId();
  const [filter, setFilter] = useState('');
  if (properties.isPending) return <p role="status">{t('ask.draft.loadingProperties')}</p>;
  if (properties.isError) return <p role="alert">{t('ask.lookupFailed')}</p>;
  if (!properties.data.length) return <p>{t('ask.draft.noProperties')}</p>;
  const term = filter.trim().toLocaleLowerCase();
  const shown = properties.data.filter((property) => !term || property.name.toLocaleLowerCase().includes(term)).slice(0, 8);

  return (
    <div className="space-y-2">
      <p className="font-medium">{t('ask.draft.whichProperty', { subject })}</p>
      {properties.data.length > 6 && (
        <>
          <label htmlFor={filterId} className="sr-only">
            {t('ask.draft.filterProperties')}
          </label>
          <Input
            id={filterId}
            value={filter}
            autoComplete="off"
            placeholder={t('ask.draft.filterProperties')}
            onChange={(event) => setFilter(event.target.value)}
          />
        </>
      )}
      <ul className="divide-y rounded-md border" aria-label={t('ask.draft.whichProperty', { subject })}>
        {shown.map((property) => (
          <li key={property.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center px-3 py-2 text-left font-medium text-primary-text hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => onChoose(property.id)}
            >
              {property.name}
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p>{t('ask.draft.noMatchingProperty')}</p>}
    </div>
  );
}
