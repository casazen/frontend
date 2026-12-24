import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { typeTitle } from '@/features/todo/lib/todo-model';
import { eventLabelKey, stayChangeLimits } from '@/lib/routine-model';
import type { ProposedAction, ProposedRoutine, RecurringWork, RoutineProposal } from '@/types';
import { actionTextKey, changesStay, isTimed, isWithoutAi, messagesOf, TURN_LENGTH, type AutomationKind } from './automation-model';
import { Flow } from './automation-parts';
import { MessageText } from './message-text';
import { useAutomationOffers, type AutomationState } from './use-automation-offers';
import type { RoutineConversationState } from './use-routine-conversation';

function Said({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-sm font-semibold text-muted-foreground">CasaZen</p>
      <div className="font-medium whitespace-pre-wrap wrap-anywhere"><span className="sr-only">{t('automation.talk.answer')} </span>{children}</div>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-warning-soft px-3.5 py-3 text-warning-foreground" data-testid="automation-limit">
      <p className="font-semibold">{title}</p>
      <div className="wrap-anywhere">{children}</div>
    </div>
  );
}

function Options({ options, onPick }: { options: readonly string[]; onPick: (option: string) => void }) {
  return (
    <div className="space-y-2">
      {options.map((option) => (
        <Button key={option} type="button" variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal text-left" onClick={() => onPick(option)}>{option}</Button>
      ))}
    </div>
  );
}

function useSteps(routine: ProposedRoutine) {
  const { t } = useTranslation();
  const span = (days: number | null, hours: number | null) => [
    days ? t('automation.talk.days', { count: days }) : '',
    hours ? t('automation.talk.hours', { count: hours }) : '',
  ].filter(Boolean).join(` ${t('automation.talk.and')} `);
  const event = t(eventLabelKey(routine.eventType));
  const offset = isTimed(routine.eventType) ? span(routine.days, routine.hours) : '';
  const between = (kind: 'nights' | 'guests', min: number | null, max: number | null) =>
    min && max ? t(`automation.talk.${kind}.between`, { min, max }) : min ? t(`automation.talk.${kind}.min`, { min }) : max ? t(`automation.talk.${kind}.max`, { max }) : '';
  return {
    when: offset ? `${event} · ${offset}` : isTimed(routine.eventType) ? `${event} · ${t('automation.talk.sameTime')}` : event,
    only: [
      routine.propertyName ?? '',
      routine.channels.map((channel) => t(`booking.source.${channel}`)).join(', '),
      between('nights', routine.minNights, routine.maxNights),
      between('guests', routine.minGuests, routine.maxGuests),
    ].filter(Boolean),
    does: (action: ProposedAction) =>
      action.type === 'Wait' ? t('automation.talk.wait', { time: span(action.days, action.hours) })
        : action.type === 'AddTag' ? t('automation.talk.tag', { tag: action.tag })
          : t(actionTextKey(action.type)),
    task: (action: ProposedAction) => [action.text, action.dueInDays ? t('automation.talk.due', { count: action.dueInDays }) : ''].filter(Boolean).join(' · '),
  };
}

function StayChange({ action }: { action: ProposedAction }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2" data-testid="stay-change-case">
      <p>{t('automation.talk.stay.quote')}</p>
      <p>{t('automation.talk.stay.accept')}</p>
      <div>
        <p>{t(actionTextKey(action.type))}</p>
        <ul role="list" className="text-sm font-normal text-muted-foreground">
          {stayChangeLimits(action).map(({ key, count }) => <li key={key}>{t(key, { count })}</li>)}
        </ul>
      </div>
      <p>{t('automation.talk.stay.mail')}</p>
    </div>
  );
}

function Proposal({ routine, conversation }: { routine: ProposedRoutine; conversation: RoutineConversationState }) {
  const { t } = useTranslation();
  const steps = useSteps(routine);
  const messages = messagesOf(routine);
  return (
    <div className="space-y-4" data-testid="routine-proposal">
      <Said>{routine.summary}</Said>
      {routine.notCovered ? <Notice title={t('automation.talk.stays')}>{routine.notCovered}</Notice> : null}
      {routine.checkInLinkDays ? (
        <Notice title={t('automation.talk.linkTitle', { count: routine.checkInLinkDays })}>
          <p>{t('automation.talk.linkBody')}</p>
          <Button type="button" variant="outline" className="mt-2 h-auto min-h-11 whitespace-normal text-left" onClick={() => conversation.send(t('automation.talk.linkFix'))}>{t('automation.talk.linkFix')}</Button>
        </Notice>
      ) : null}
      <Flow
        when={steps.when}
        only={steps.only.length ? <ul role="list">{steps.only.map((limit) => <li key={limit}>{limit}</li>)}</ul> : t('automation.talk.all')}
        does={(
          <ol className="space-y-3">
            {routine.actions.map((action, index) => {
              const message = messages.indexOf(action);
              const task = action.type === 'CreateActivity' ? steps.task(action) : '';
              return (
                <li key={index} className="space-y-1.5">
                  {action.type === 'ApplyStayChange' ? <StayChange action={action} /> : <p>{steps.does(action)}</p>}
                  {task ? <p className="text-sm font-normal text-muted-foreground">{task}</p> : null}
                  {message >= 0 ? <MessageText value={conversation.bodies[message] ?? ''} onChange={(body) => conversation.setBody(message, body)} /> : null}
                </li>
              );
            })}
          </ol>
        )}
        fail={t(changesStay(routine.actions) ? 'automation.talk.stay.fail' : 'automation.custom.fail')}
      />
    </div>
  );
}

const KIND_OF: Record<NonNullable<RecurringWork['automation']>, AutomationKind> = { Cleaning: 'cleaning', Replies: 'replies', Alloggiati: 'alloggiati', GuestDocuments: 'guestDocuments', OwnerDocuments: 'ownerDocuments' };

function Recurring({ work, onPick }: { work: readonly RecurringWork[]; onPick: (kind: AutomationKind) => void }) {
  const { t, i18n } = useTranslation();
  const offers = useAutomationOffers();
  if (work.length === 0) return <Said>{t('automation.talk.nothingRecurs')}</Said>;
  return (
    <div className="space-y-2" data-testid="automation-recurring">
      <Said>{t('automation.talk.recurs')}</Said>
      <ul role="list" className="divide-y">
        {work.map(({ activityType, count, automation }) => {
          const kind = automation ? KIND_OF[automation] : undefined;
          const state: AutomationState | undefined = kind && offers[kind];
          const title = typeTitle(activityType, { t, exists: (key) => i18n.exists(key) });
          const Icon = kind && isWithoutAi(kind) ? RefreshCw : Sparkles;
          const note = state === 'active' ? t('automation.talk.already') : state ? '' : t('automation.talk.yours');
          return (
            <li key={activityType} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere">{title}</p>
                <p className="text-sm text-muted-foreground">{[t('automation.talk.times', { count }), note].filter(Boolean).join(' · ')}</p>
              </div>
              {kind && (state === 'available' || state === 'needsModule') ? (
                <Button type="button" variant="outline" className="min-h-11 shrink-0" aria-label={t('automation.forWork', { action: t('automation.talk.handOver'), title })}
                  onClick={() => onPick(kind)} data-testid={`automation-recurring-${activityType}`}>
                  <Icon aria-hidden="true" className="size-4" />{t('automation.talk.handOver')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const REPLY_LABEL = { Proposal: 'change', Question: 'reply', Impossible: 'askAgain', Recurring: 'handOverMore', Unclear: 'retry' } as const;

export function RoutineConversation({ conversation, onPick, onManual }: { conversation: RoutineConversationState; onPick: (kind: AutomationKind) => void; onManual: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [reply, setReply] = useState('');
  const last = useRef<HTMLDivElement>(null);
  const { turns, answer, reading, send } = conversation;
  useEffect(() => { if (turns.length > 1) last.current?.scrollIntoView?.({ block: 'start' }); }, [turns.length, answer]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    send(reply);
    setReply('');
  };
  const lost = answer === 'failed' || answer?.outcome === 'Unclear';

  return (
    <div className="space-y-4" data-testid="automation-conversation">
      {turns.map((turn, index) => (turn.from === 'host' ? (
        <div key={index} ref={index === turns.length - 1 ? last : undefined} className="ml-auto w-fit max-w-[88%] rounded-lg bg-(--ink-100) px-3.5 py-2.5">
          <p className="text-sm font-semibold text-muted-foreground">{t('automation.talk.you')}</p>
          <p className="wrap-anywhere">{turn.text}</p>
        </div>
      ) : <Said key={index}>{turn.shown ?? turn.text}</Said>))}
      <div aria-live="polite" aria-busy={reading} className="space-y-4">
        {reading ? (
          <p className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{t('automation.talk.reading')}</p>
        ) : answer === 'failed' ? <Said>{t('automation.talk.failed')}</Said>
          : answer?.outcome === 'Proposal' && answer.routine ? <Proposal routine={answer.routine} conversation={conversation} />
            : answer?.outcome === 'Question' ? <><Said>{answer.message ?? t('automation.talk.whichHome')}</Said><Options options={answer.options} onPick={send} /></>
              : answer?.outcome === 'Impossible' ? (
                <>
                  <Notice title={t('automation.talk.cannot')}>{answer.message ?? t('automation.talk.cannotBody')}</Notice>
                  {answer.options.length ? <><p className="font-semibold">{t('automation.talk.instead')}</p><Options options={answer.options} onPick={send} /></> : null}
                </>
              ) : answer?.outcome === 'Recurring' ? <Recurring work={answer.recurring} onPick={onPick} />
                : answer ? <Said>{t('automation.talk.unclear')}</Said> : null}
      </div>
      {answer ? (
        <form onSubmit={submit} className="space-y-1.5">
          <Label htmlFor={id}>{t(`automation.talk.${lost ? 'retry' : REPLY_LABEL[(answer as RoutineProposal).outcome]}`)}</Label>
          <div className="flex gap-2">
            <Input id={id} autoComplete="off" maxLength={TURN_LENGTH} value={reply} onChange={(event) => setReply(event.target.value)} className="min-w-0 flex-1" data-testid="automation-reply" />
            <Button type="submit" variant="outline" className="min-h-11" disabled={!reply.trim()}>{t('automation.talk.send')}</Button>
          </div>
        </form>
      ) : null}
      {lost ? <button type="button" className="min-h-11 font-semibold underline underline-offset-3" onClick={onManual} data-testid="automation-manual">{t('automation.talk.manual')}</button> : null}
    </div>
  );
}
