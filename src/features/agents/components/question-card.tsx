import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useSettingsPagePath } from '@/features/settings-center/use-settings-page-path';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { useAnswerAgentRun } from '@/queries/agents.queries';
import { MAX_TEXT_ANSWER, amountInput, currencyName, deadlineText, euros, isAnsweredInRun, isReadInRun, needsPerson, touchesRevenueLimits, orderedOptions, parseAmount, type AskingRun } from '../agents-model';
import { agentRunPath } from '../agents-paths';
import { useAgentsBase } from '../use-agents-base';
import { portalInputOf } from '../portals/portal-model';
import { useOpenPortal } from '../portals/use-open-portal';
import { TopicTile } from './agent-parts';
import { LINK_BUTTON } from './agent-looks';
import { REJECT_OPTION, RejectReason } from './reject-reason';
import { useAgentText } from '../use-agent-text';
import { ComputedPrices, PriceProposal } from '../results/price-proposal';

interface QuestionCardProps {
  run: AskingRun;
  /** In the list the card says which job is asking and leads to it; in the page of the job it says what happens without an answer. */
  place: 'list' | 'run';
  canAnswer: boolean;
  onOpenPerson?: (run: AskingRun) => void;
  onAnswered?: () => void;
}

export function QuestionCard({ run, place, canAnswer, onOpenPerson, onAnswered }: QuestionCardProps) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const titleId = useId();
  const answer = useAnswerAgentRun();
  const [otherAmount, setOtherAmount] = useState(false);
  const [amountClosed, setAmountClosed] = useState(false);
  const [refusal, setRefusal] = useState<'closed' | 'open' | 'left'>('closed');
  const openPortal = useOpenPortal();
  const canSeePrices = useWorkspace().hasPermission('short-rent', 'property.write');
  const { question } = run;
  const portal = portalInputOf(question);
  const amount = question.input?.kind === 'amount' ? question.input : null;
  const inWords = question.input?.kind === 'text';
  const deadline = deadlineText(question.deadline ?? run.deadline, i18n.language);
  const path = agentRunPath(base, run.id);
  // The access is given in its panel, and the job goes on by itself: «Entra» is never an answer.
  const options = orderedOptions(question.options).filter((option) => !portal || !option.primary || openPortal);
  const primary = question.options.find((option) => option.primary);
  // Prices to look at, words to read and answers to write need the room of the page of the job.
  const byPage = place === 'list' && (isAnsweredInRun(question) || isReadInRun(question));
  const byPanel = place === 'list' && needsPerson(question) && Boolean(onOpenPerson);
  const Title = place === 'list' ? 'h3' : 'h2';

  const rejecting = canAnswer && refusal === 'open' ? question.options.find((option) => option.key === REJECT_OPTION) : undefined;

  function send(option: string, value?: number | string, reason?: string) {
    // Not the callback of `mutate`: an answered question leaves the page before it would run, and the focus would be lost with it.
    answer.mutateAsync({ id: run.id, answer: { waitId: question.id, option, ...(value === undefined ? {} : { value }), ...(reason ? { reason } : {}) } }).then(() => {
      if (document.activeElement === null || document.activeElement === document.body) onAnswered?.();
    }, () => undefined);
  }

  const detail = place === 'run'
    ? [deadline && t('agents.question.answerBySentence', { deadline: say(deadline) }), question.detail].filter(Boolean).join(' ')
    : question.detail;

  return (
    <article aria-labelledby={titleId} data-testid={`agent-question-${run.id}`} className="rounded-lg border bg-card px-5 py-4 max-md:p-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <TopicTile code={question.code} />
        <div className="min-w-0 flex-[1_1_13.75rem]">
          <Title id={titleId} className="font-sans text-base font-semibold tracking-normal wrap-anywhere">
            {place === 'list'
              ? <Link to={path} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{question.title}</Link>
              : question.title}
          </Title>
          {place === 'list' ? (
            <p className="mt-0.5 text-sm text-(--stone-700) wrap-anywhere">
              <span className="max-md:hidden">{run.flowName} · </span>
              {[run.subject?.label, deadline && t('agents.question.answerBy', { deadline: say(deadline) })].filter(Boolean).join(' · ')}
            </p>
          ) : null}
          {detail ? <p className={cn('mt-0.5 text-sm text-(--stone-700) wrap-anywhere', byPage ? 'line-clamp-3' : 'whitespace-pre-line')}>{detail}</p> : null}
          {canAnswer ? null : <p className="mt-0.5 text-sm text-(--stone-700) wrap-anywhere" data-testid="agent-question-for-others">{t('apiErrors.codes.agentAnswerNotAllowed')}</p>}
          {canAnswer && !rejecting && place === 'run' && amount && !otherAmount
            ? <button type="button" className={`${LINK_BUTTON} -mb-2`} autoFocus={amountClosed} onClick={() => setOtherAmount(true)} data-testid="agent-other-amount">{t('agents.question.otherAmount')}</button>
            : null}
        </div>
        {!canAnswer || rejecting ? null : byPanel ? (
          <Button type="button" className="min-h-11 max-md:w-full" aria-haspopup="dialog" onClick={() => onOpenPerson?.(run)} data-testid={`agent-question-open-${run.id}`}>
            {t('agents.question.see')}
          </Button>
        ) : byPage ? (
          <Button asChild className="min-h-11 max-md:w-full"><Link to={path} data-testid={`agent-question-open-${run.id}`}>{t('agents.question.open')}</Link></Button>
        ) : (
          <div className="flex gap-4 max-md:w-full max-md:gap-2 max-md:*:flex-1">
            {place === 'list' && options.length < 2 ? <Button asChild variant="outline" className="min-h-11"><Link to={path}>{t('agents.question.open')}</Link></Button> : null}
            {options.filter((option) => !inWords || !option.primary).map((option) => (
              <Button
                key={option.key}
                type="button"
                variant={option.primary ? 'default' : 'outline'}
                className="min-h-11 whitespace-normal"
                disabled={answer.isPending}
                aria-haspopup={portal && option.primary ? 'dialog' : undefined}
                autoFocus={refusal === 'left' && option.key === REJECT_OPTION}
                onClick={() => {
                  if (portal && option.primary) openPortal?.(portal.value.connectionId);
                  else if (option.key === REJECT_OPTION) setRefusal('open');
                  else send(option.key, option.primary ? amount?.value : undefined);
                }}
                data-testid={`agent-answer-${option.key}`}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      {place === 'run' && question.input?.kind === 'calendarChange' && canSeePrices ? <div className="mt-4 border-t border-(--stone-100) pt-4"><PriceProposal request={question.input.value} /></div> : null}
      {place === 'run' && question.input?.kind === 'priceProposal' ? <div className="mt-4 border-t border-(--stone-100) pt-4"><ComputedPrices houses={question.input.value.houses} /></div> : null}
      {canAnswer && !rejecting && place === 'run' && inWords && primary ? <WordsForm label={primary.label} busy={answer.isPending} onSend={(text) => send(primary.key, text)} /> : null}
      {canAnswer && !rejecting && place === 'run' && amount && primary && otherAmount
        ? <AmountForm initial={amount.value} currency={amount.currency ?? 'EUR'} busy={answer.isPending} onCancel={() => { setAmountClosed(true); setOtherAmount(false); }} onSend={(value) => send(primary.key, value)} />
        : null}
      {rejecting ? <RejectReason className="mt-4" label={rejecting.label} busy={answer.isPending} onBack={() => setRefusal('left')} onReject={(reason) => send(rejecting.key, undefined, reason)} /> : null}
      {touchesRevenueLimits(question) ? <RevenueLimitsLink /> : null}
    </article>
  );
}

function RevenueLimitsLink() {
  const { t } = useTranslation();
  const path = useSettingsPagePath('bookings', 'revenue-strategy');
  if (!path) return null;
  return (
    <div className="flex md:justify-end">
      <Link to={path} className={`${LINK_BUTTON} gap-1.5`} data-testid="agent-revenue-limits"><ExternalLink aria-hidden="true" className="size-4" />{t('agents.question.limits')}</Link>
    </div>
  );
}

function AmountForm({ initial, currency, busy, onCancel, onSend }: { initial: number; currency: string; busy: boolean; onCancel: () => void; onSend: (value: number) => void }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [text, setText] = useState(() => amountInput(initial, i18n.language));
  const [checked, setChecked] = useState(false);
  const typed = parseAmount(text);
  const value = typed === 0 ? null : typed;
  const problem = checked && value === null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (value !== null) onSend(value);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 border-t border-(--stone-100) pt-3">
      <label htmlFor={id} className="text-sm font-semibold">{t('agents.question.amountIn', { currency: currencyName(currency, i18n.language) })}</label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Input id={id} autoFocus inputMode="decimal" autoComplete="off" className="h-11 w-32 max-md:flex-1" value={text} onChange={(event) => setText(event.target.value)}
          aria-invalid={problem || undefined} aria-describedby={problem ? `${id}-problem` : undefined} />
        <Button type="submit" className="min-h-11" disabled={busy}>
          {value === null ? t('agents.question.sendAmount') : t('agents.question.sendThisAmount', { amount: euros(value, currency, i18n.language) })}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onCancel}>{t('agents.cancel')}</Button>
      </div>
      {problem ? <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-danger-foreground">{t('agents.question.amountProblem')}</p> : null}
    </form>
  );
}

function WordsForm({ label, busy, onSend }: { label: string; busy: boolean; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const words = text.trim();
  const problem = checked && words === '';

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (words !== '') onSend(words);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-2 border-t border-(--stone-100) pt-4" data-testid="agent-answer-words">
      <label htmlFor={id} className="block text-sm font-semibold">{t('agents.builder.yourAnswer')}</label>
      <Textarea id={id} rows={3} maxLength={MAX_TEXT_ANSWER} value={text} onChange={(event) => setText(event.target.value)} aria-invalid={problem || undefined} aria-describedby={problem ? `${id}-problem` : undefined} />
      {problem ? <p id={`${id}-problem`} role="alert" className="text-sm text-danger-foreground">{t('agents.question.wordsProblem')}</p> : null}
      <Button type="submit" className="min-h-11 whitespace-normal max-md:w-full" disabled={busy}>{label}</Button>
    </form>
  );
}
