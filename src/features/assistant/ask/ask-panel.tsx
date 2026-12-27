import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarCheck, MessageCircleQuestion, PenLine, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getArea } from '@/config/areas';
import { isDemoMode } from '@/config/demo.config';
import type { AppContextKey } from '@/config/route-manifest';
import { useCommandContext } from '@/components/shared/command-palette/use-command-context';
import { useUiStore } from '@/store/ui-store';
import { cn } from '@/lib/utils';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { automationIntent, canBeHandedOver, isWithoutAi, TURN_LENGTH, type AutomationKind } from '@/features/automation/automation-model';
import { useAutomationStore } from '@/features/automation/automation-store';
import { isOffered, ROUTINES_PATH, useAutomationOffers } from '@/features/automation/use-automation-offers';
import { AGENTS_PATH } from '@/features/agents/agents-paths';
import { useRequestOpen, useStartRequest } from '@/features/agents/builder/use-builder';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { getProblemMessage } from '@/lib/api-errors';
import { asksForIncompleteArrivals } from './arrivals-capability';
import type { AskRequest } from './ask-context';
import type { DraftGates } from './draft-kinds';
import { ArrivalsResult } from './arrivals-result';
import { availableTopics, resolveAsk, type AskAnswer } from './navigation';
import { TopicAnswer } from './topic-answer';
import { topicById, type AskTopic } from './topics';

interface Props {
  area: AppContextKey;
  orgName: string | null;
  propertyId: string | null;
  bookingId: string | null;
  scope: string;
  canReadArrivals: boolean;
  drafts: DraftGates;
  request: AskRequest;
  opener: HTMLElement;
  onClose: () => void;
}

type View =
  | { kind: 'idle' }
  | { kind: 'thinking' }
  | { kind: 'arrivals' }
  | { kind: 'automations'; kinds: AutomationKind[]; text: string }
  | { kind: 'builder' }
  | { kind: 'topic'; topic: AskTopic; propertyId: string | null; autoDraft: boolean }
  | { kind: 'answer'; answer: AskAnswer };

const EXAMPLES = [
  { topic: 'arrival-instructions', key: 'ask.examples.arrival' },
  { topic: 'access-wifi', key: 'ask.examples.wifi' },
  { topic: 'local-tips', key: 'ask.examples.localTips' },
] as const;

// What the server accepts for a search.
const QUESTION_LENGTH = 200;

const CREATES_ROUTINE = [ROUTINES_PATH, AGENTS_PATH];

const AskBuilder = lazy(() => import('@/features/agents/builder/ask-builder'));

const PROPOSED: readonly AutomationKind[] = ['cleaning', 'replies', 'balances'];

function AutomationButton({ kind, hint, onClick }: { kind: AutomationKind; hint?: string; onClick: () => void }) {
  const { t } = useTranslation();
  const Icon = kind === 'custom' ? PenLine : isWithoutAi(kind) ? RefreshCw : Sparkles;
  return (
    <Button type="button" variant="outline" className="h-auto min-h-14 w-full justify-start whitespace-normal py-2 text-left" onClick={onClick} data-testid={`ask-automate-${kind}`}>
      <Icon aria-hidden="true" className={cn('size-5 shrink-0', isWithoutAi(kind) ? 'text-(--ink-700)' : 'text-(--ametista-700)')} />
      <span className="min-w-0">
        <span className="block font-semibold">{t(`automation.kind.${kind}.title`)}</span>
        <span className="block text-sm font-normal text-muted-foreground">{hint ?? t(`automation.kind.${kind}.hint`)}</span>
      </span>
    </Button>
  );
}

function HandOverButton({ hint, onClick }: { hint: string; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button type="button" variant="outline" className="h-auto min-h-14 w-full justify-start whitespace-normal py-2 text-left" onClick={onClick} data-testid="ask-hand-over-words">
      <PenLine aria-hidden="true" className="size-5 shrink-0 text-(--ametista-700)" />
      <span className="min-w-0">
        <span className="block font-semibold">{t('agents.handOver')}</span>
        <span className="block text-sm font-normal text-muted-foreground">{hint}</span>
      </span>
    </Button>
  );
}

function initialView(request: AskRequest, propertyId: string | null): View {
  if (request.intent === 'arrivals.incompleteToday') return { kind: 'arrivals' };
  if (request.intent === 'topic') {
    const topic = topicById(request.topic);
    if (topic) return { kind: 'topic', topic, propertyId: request.propertyId ?? propertyId, autoDraft: Boolean(request.draft) };
  }
  return { kind: 'idle' };
}

export default function AskPanel({
  area,
  orgName,
  propertyId,
  bookingId,
  scope,
  canReadArrivals,
  drafts,
  request,
  opener,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const id = useId();
  const initialQuestion = request.intent === 'search' ? request.question : undefined;
  const [view, setView] = useState<View>(() => initialView(request, propertyId));
  const [term, setTerm] = useState(initialQuestion ?? '');
  const navigated = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const context = useCommandContext(area);
  const mobilePrimary = useUiStore((state) => state.mobilePrimaryVisible);
  const navigate = useNavigate();
  const offers = useAutomationOffers(area === 'short-rent');
  const automates = Object.keys(offers).length > 0;
  const { flags } = useFeatureFlags();
  // The sentence is handed over as it is to the conversation of «Crea la tua routine», which asks and answers there.
  const talks = automates && flags.routineProposals && Boolean(offers.custom);
  const openAutomation = useAutomationStore((state) => state.open);
  const { builder } = useAgentsOn();
  const startRequest = useStartRequest();
  const requestOpen = useRequestOpen();
  const place = { ...(propertyId ? { propertyId } : {}), ...(bookingId ? { bookingId } : {}) };
  const pending = useRef<AbortController | null>(null);
  const handingOver = useRef<string | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const sourceChosen = () => {
    navigated.current = true;
    onClose();
  };
  const handOver = (kind: AutomationKind | undefined, text?: string) => {
    sourceChosen();
    openAutomation({ kind, text, propertyId: propertyId ?? undefined });
  };
  const handOverInWords = async (text: string) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    handingOver.current = text;
    setView({ kind: 'thinking' });
    try {
      await startRequest(text, place);
      if (!controller.signal.aborted) setView({ kind: 'builder' });
    } catch (error) {
      if (!controller.signal.aborted) setView({ kind: 'answer', answer: { links: [], message: getProblemMessage(error, t) ?? t('agents.builder.error') } });
    } finally {
      if (handingOver.current === text) handingOver.current = null;
    }
  };
  const chooseAutomation = (named: AutomationKind[], text: string) => {
    const open = named.filter((kind) => offers[kind]);
    // The ready-made jobs keep their panel; whatever has none is a flow to build from the words.
    if (builder && !open.some((kind) => kind !== 'custom')) {
      if (named.length === 0) setView({ kind: 'builder' });
      else void handOverInWords(text);
    } else if (named.length === 0) handOver(undefined);
    else if (open.length === 0) setView({ kind: 'answer', answer: { links: [], message: t('ask.accessUnavailable') } });
    else if (named.length === 1) handOver(offers[open[0]] === 'active' ? undefined : open[0], text);
    else setView({ kind: 'automations', kinds: open.filter((kind) => kind !== 'custom'), text });
  };
  const ask = async (value: string) => {
    // Asked again while CasaZen is still answering them, the same words would open a second conversation.
    if (handingOver.current === value.trim()) return;
    pending.current?.abort();
    const wanted = automates || builder ? automationIntent(value, talks || builder) : null;
    if (wanted) {
      chooseAutomation(wanted, value.trim());
      return;
    }
    if (asksForIncompleteArrivals(value)) {
      setView(canReadArrivals ? { kind: 'arrivals' } : { kind: 'answer', answer: { links: [], message: t('ask.accessUnavailable') } });
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setView({ kind: 'thinking' });
    try {
      const next = await resolveAsk(value.trim().slice(0, QUESTION_LENGTH), context, orgName, controller.signal);
      if (controller.signal.aborted) return;
      const topic = topicById(next.topic);
      if (topic) {
        setView({ kind: 'topic', topic, propertyId, autoDraft: false });
      } else if (next.direct && next.links.length === 1) {
        const { to, state } = next.links[0];
        // A routine to create is prepared here, in the same panel as everywhere else; the library stays a page.
        if ((automates || builder) && canBeHandedOver(value) && CREATES_ROUTINE.some((path) => to.startsWith(`${path}?`)) && (to.includes('view=create') || to.includes('preset='))) {
          const named = automationIntent(`automatizza ${value}`) ?? [];
          chooseAutomation(named.length > 0 ? named : ['custom'], value.trim());
          return;
        }
        sourceChosen();
        navigate(to, { state });
      } else if (builder && !isDemoMode && next.notUnderstood && handingOver.current === null && !requestOpen()) {
        // What no page answers may be a question on how CasaZen works: the conversation of «Affida un lavoro» reads the guide. One that is open, or being opened,
        // stays where it is, and the demo, whose conversation only shows how a flow is made, keeps the answer it had.
        void handOverInWords(value.trim());
      } else {
        setView({ kind: 'answer', answer: next });
      }
    } catch {
      if (!controller.signal.aborted) setView({ kind: 'answer', answer: { links: [], message: t('ask.lookupFailed') } });
    }
  };
  useEffect(() => {
    // Once, when the dialog opens with a question: asking again at every render would be a loop. StrictMode runs this twice and the first request is aborted by the cleanup above.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialQuestion?.trim()) void ask(initialQuestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const detail = bookingId
    ? t('ask.bookingContext')
    : propertyId
      ? t('ask.selectedProperty')
      : canReadArrivals
        ? t('ask.allProperties')
        : null;
  const queryLabel = [orgName, t(getArea(area).nameKey), detail].filter(Boolean).join(' · ');
  const topics = new Set(availableTopics(context).map((topic) => topic.id));
  const proposals = PROPOSED.filter((kind) => isOffered(offers[kind]));
  const examples = EXAMPLES.filter((example) => topics.has(example.topic));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={cn(
          'max-h-[82dvh] overflow-y-auto overscroll-contain sm:max-w-2xl',
          mobilePrimary &&
            'max-sm:bottom-[calc(var(--bottom-nav-height)+var(--mobile-primary-height)+env(safe-area-inset-bottom))] max-sm:max-h-[60dvh]',
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!navigated.current && opener.isConnected) opener.focus({ preventScroll: true });
        }}
      >
        <DialogHeader className="rounded-xl bg-primary-soft px-4 py-4 pr-8 text-left">
          <DialogTitle ref={title} tabIndex={-1} className="flex items-center gap-3 text-xl tracking-tight outline-none">
            <Sparkles className="size-9 rounded-lg bg-card p-2 text-primary-text" aria-hidden="true" />
            {t('ask.title')}
          </DialogTitle>
          <DialogDescription className="break-words text-primary-text">
            {queryLabel}
            {isDemoMode && <> · {t('ask.demo')}</>}
          </DialogDescription>
        </DialogHeader>
        {view.kind === 'builder' && (
          <Suspense fallback={<p role="status" className="text-sm font-medium">{t('ask.resolving')}</p>}>
            <AskBuilder context={place} onBack={() => setView({ kind: 'idle' })} onClose={sourceChosen} />
          </Suspense>
        )}
        <form
          hidden={view.kind === 'builder'}
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (term.trim()) void ask(term);
          }}
        >
          <label htmlFor={id} className="text-sm font-medium">
            {t('ask.field')}
          </label>
          <div className="flex items-center gap-2">
            <Input
              id={id}
              autoComplete="off"
              maxLength={talks || builder ? TURN_LENGTH : QUESTION_LENGTH}
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={t(talks ? 'automation.ask.talk' : automates ? 'automation.ask.placeholder' : 'ask.placeholder')}
              className="min-w-0 flex-1"
            />
            <Button type="submit" disabled={!term.trim()} aria-label={t('ask.submit')}>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>

        {view.kind === 'arrivals' && <ArrivalsResult scope={scope} propertyId={propertyId} onNavigate={sourceChosen} />}

        {view.kind === 'automations' && (
          <div className="space-y-2" aria-live="polite" data-testid="ask-automations">
            <p className="font-medium">{t('automation.ask.which')}</p>
            {view.kinds.map((kind) => <AutomationButton key={kind} kind={kind} onClick={() => handOver(offers[kind] === 'active' ? undefined : kind)} />)}
            {builder
              ? <HandOverButton hint={t('automation.ask.yours')} onClick={() => void handOverInWords(view.text)} />
              : offers.custom && <AutomationButton kind="custom" hint={t('automation.ask.yours')} onClick={() => handOver('custom', view.text)} />}
          </div>
        )}

        {view.kind === 'topic' && (
          <TopicAnswer
            key={view.topic.id}
            topic={view.topic}
            propertyId={view.propertyId}
            bookingId={bookingId}
            drafts={drafts}
            autoDraft={view.autoDraft}
            onNavigate={sourceChosen}
          />
        )}

        {(view.kind === 'thinking' || view.kind === 'answer') && (
          <div
            aria-live="polite"
            aria-busy={view.kind === 'thinking'}
            className="space-y-3 rounded-xl border bg-surface-2 p-4 text-sm"
            data-testid="ask-answer"
          >
            {view.kind === 'thinking' ? (
              <p className="font-medium">{t('ask.resolving')}</p>
            ) : (
              <>
                {view.answer.message && <p className="font-medium">{view.answer.message}</p>}
                {view.answer.links.length > 0 && (
                  <ul className="divide-y rounded-md border bg-card">
                    {view.answer.links.map((link) => (
                      <li key={link.to}>
                        <Link
                          to={link.to}
                          state={link.state}
                          onClick={sourceChosen}
                          className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 hover:bg-muted"
                        >
                          <span>
                            <span className="font-medium text-primary-text">{link.title}</span>
                            {link.detail && (
                              <span className="block text-xs text-muted-foreground">
                                {t('ask.inMenu', { where: link.detail })}
                              </span>
                            )}
                          </span>
                          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}

        {(view.kind === 'idle' || view.kind === 'answer') && (
          <div className="space-y-2">
            {view.kind === 'idle' && <p className="text-sm text-muted-foreground">{t(automates ? 'automation.ask.hint' : 'ask.searchHint')}</p>}
            {canReadArrivals && (
              <Button
                type="button"
                variant="soft"
                className="min-h-11 h-auto w-full justify-start whitespace-normal text-left"
                onClick={() => {
                  setTerm(t('ask.question'));
                  void ask(t('ask.question'));
                }}
              >
                <CalendarCheck aria-hidden="true" className="size-5 shrink-0" />
                {t('ask.question')}
              </Button>
            )}
            {view.kind === 'idle' && ((automates && proposals.length > 0) || builder) && (
              <section className="space-y-2 pt-2" data-testid="ask-hand-over">
                <h3 className="text-sm font-semibold">{t('automation.ask.section')}</h3>
                {automates && proposals.map((kind) => <AutomationButton key={kind} kind={kind} onClick={() => handOver(kind)} />)}
                {builder && <HandOverButton hint={t('agents.builder.ownWords')} onClick={() => setView({ kind: 'builder' })} />}
              </section>
            )}
            {view.kind === 'answer' && builder && term.trim() && <HandOverButton hint={t('automation.ask.yours')} onClick={() => void handOverInWords(term.trim())} />}
            {examples.map((example) => (
              <Button
                key={example.topic}
                type="button"
                variant="outline"
                className="min-h-11 h-auto w-full justify-start whitespace-normal text-left"
                onClick={() => {
                  const topic = topicById(example.topic);
                  setTerm(t(example.key));
                  if (topic) setView({ kind: 'topic', topic, propertyId, autoDraft: false });
                }}
              >
                <MessageCircleQuestion aria-hidden="true" className="size-5 shrink-0" />
                {t(example.key)}
              </Button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
