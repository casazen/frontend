import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CircleCheck, FlaskConical, House, Languages, ListTodo, LockKeyhole, ShieldAlert, Sparkles, UserRound } from 'lucide-react';
import { useTilt } from './use-tilt';

type GuestLanguage = 'de' | 'en' | 'fr' | 'es' | 'it';
type Channel = 'airbnb' | 'booking';
type Face = 'front' | 'back';
type Outcome = 'none' | 'sent' | 'discarded';

interface SandboxMessage {
  key: string;
  lang: GuestLanguage;
  kind: 'draft' | 'todo';
  initials: string;
  channel: Channel;
}

// A draft ships only when its text is a real assistant output: Lukas's message, situation, confidence and draft are the ones on
// the real screen public/site/ai/assistant.webp, and the translations are the app's «Traduci» output of that capture. Marco's
// request has no draft on purpose: a sensitive situation set to «Decide una persona» becomes a «Da fare» instead.
const MESSAGES: readonly SandboxMessage[] = [
  { key: 'lukas', lang: 'de', kind: 'draft', initials: 'LW', channel: 'airbnb' },
  { key: 'marco', lang: 'it', kind: 'todo', initials: 'MR', channel: 'booking' },
];

interface View {
  key: string;
  face: Face;
  outcome: Outcome;
  translated: boolean;
  draftTranslated: boolean;
  editing: boolean;
  text: string | null;
  bubbleSwaps: number;
  draftSwaps: number;
}

type FocusTarget = 'heading' | 'field' | 'another' | 'radio';

const STEPS = ['pick', 'prepare', 'decide'] as const;

function stepState(index: number, done: number): 'done' | 'current' | 'next' {
  if (index < done) return 'done';
  return index === done ? 'current' : 'next';
}

function freshView(key: string): View {
  return { key, face: 'front', outcome: 'none', translated: false, draftTranslated: false, editing: false, text: null, bubbleSwaps: 0, draftSwaps: 0 };
}

interface CardRefs {
  heading: RefObject<HTMLHeadingElement | null>;
  field: RefObject<HTMLTextAreaElement | null>;
  another: RefObject<HTMLButtonElement | null>;
}

interface CardActions {
  toggleTranslate: () => void;
  toggleDraftTranslate: () => void;
  prepare: () => void;
  edit: () => void;
  write: (text: string) => void;
  approve: () => void;
  reject: () => void;
  another: () => void;
}

export function AssistantSandbox({ id = 'prova' }: { id?: string }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const stage = useTilt<HTMLDivElement>(6);
  const reader: GuestLanguage = i18n.language === 'en' ? 'en' : 'it';
  const [view, setView] = useState<View>(() => freshView(MESSAGES[0].key));

  const focusNext = useRef<FocusTarget | null>(null);
  const radios = useRef<Record<string, HTMLInputElement | null>>({});
  const refs: CardRefs = { heading: useRef(null), field: useRef(null), another: useRef(null) };

  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'heading') refs.heading.current?.focus();
    else if (target === 'field') refs.field.current?.focus();
    else if (target === 'another') refs.another.current?.focus();
    else if (target === 'radio') radios.current[view.key]?.focus();
  });

  const update = (change: Partial<View>, focus?: FocusTarget) => {
    focusNext.current = focus ?? null;
    setView((current) => ({ ...current, ...change }));
  };

  const draftOf = (key: string) => t(`site.sandbox.messages.${key}.draft`);

  const actions: CardActions = {
    toggleTranslate: () => setView((current) => ({ ...current, translated: !current.translated, bubbleSwaps: current.bubbleSwaps + 1 })),
    toggleDraftTranslate: () => setView((current) => ({ ...current, draftTranslated: !current.draftTranslated, draftSwaps: current.draftSwaps + 1 })),
    prepare: () => update({ face: 'back' }, 'heading'),
    edit: () => update({ editing: true, draftTranslated: false, text: view.text ?? draftOf(view.key) }, 'field'),
    write: (text) => setView((current) => ({ ...current, text })),
    approve: () => update({ outcome: 'sent', editing: false }, 'another'),
    reject: () => update({ outcome: 'discarded', editing: false }, 'another'),
    another: () => {
      const next = MESSAGES[(MESSAGES.findIndex((message) => message.key === view.key) + 1) % MESSAGES.length];
      focusNext.current = 'radio';
      setView(freshView(next.key));
    },
  };

  const done = view.face === 'front' ? 1 : view.outcome === 'none' ? 2 : 3;
  const live = view.outcome === 'sent' ? t('site.sandbox.outcome.sent') : view.outcome === 'discarded' ? t('site.sandbox.outcome.discarded') : '';

  return (
    <section id={id} className="cz-sbx" aria-labelledby={`${uid}-title`}>
      <div className="cz-sbx-inner">
        <div className="cz-sbx-head">
          <h2 id={`${uid}-title`} className="cz-sbx-title">
            {t('site.sandbox.title')}
          </h2>
          <p className="cz-sbx-intro">{t('site.sandbox.intro')}</p>
        </div>

        <div className="cz-sbx-grid">
          <div className="cz-sbx-side">
            <fieldset className="cz-sbx-inbox">
              <legend className="cz-sbx-legend">{t('site.sandbox.inbox')}</legend>
              <div className="cz-sbx-options">
                {MESSAGES.map((message) => (
                  <label key={message.key} className="cz-sbx-option" data-message={message.key}>
                    <input
                      ref={(element) => {
                        radios.current[message.key] = element;
                      }}
                      type="radio"
                      className="cz-sbx-radio"
                      name={`${uid}-message`}
                      value={message.key}
                      checked={view.key === message.key}
                      onChange={() => setView(freshView(message.key))}
                      aria-labelledby={`${uid}-${message.key}-name`}
                      aria-describedby={`${uid}-${message.key}-line`}
                    />
                    <span className="cz-sbx-avatar" aria-hidden="true">
                      {message.initials}
                    </span>
                    <span className="cz-sbx-option__body">
                      <span className="cz-sbx-option__top">
                        <span id={`${uid}-${message.key}-name`} className="cz-sbx-option__name">
                          {t(`site.sandbox.messages.${message.key}.name`)}
                        </span>
                        <span className="cz-sbx-option__time">{t(`site.sandbox.messages.${message.key}.time`)}</span>
                      </span>
                      <span id={`${uid}-${message.key}-line`} className="cz-sbx-option__line" lang={message.lang}>
                        {t(`site.sandbox.messages.${message.key}.text`)}
                      </span>
                      <span className="cz-sbx-option__tags">
                        <span className="cz-sbx-tag">{t(`site.sandbox.languages.${message.lang}`)}</span>
                        <span className="cz-sbx-tag">{t(`site.sandbox.channels.${message.channel}`)}</span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="cz-sbx-steps">
              <p className="cz-sbx-steps__title">{t('site.sandbox.steps.title')}</p>
              <ol className="cz-sbx-steps__list">
                {STEPS.map((step, index) => {
                  const state = stepState(index, done);
                  return (
                    <li key={step} className="cz-sbx-step" data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                      <span className="cz-sbx-step__mark" aria-hidden="true">
                        {state === 'done' ? <Check strokeWidth={3} /> : index + 1}
                      </span>
                      <span>{t(`site.sandbox.steps.${step}`)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          <div className="cz-sbx-stage-col">
            <div ref={stage} className="cz-sbx-stage">
              <div className="cz-sbx-tilt">
                {MESSAGES.map((message) => {
                  const selected = message.key === view.key;
                  return (
                    <SandboxCard
                      key={message.key}
                      uid={uid}
                      message={message}
                      view={selected ? view : freshView(message.key)}
                      selected={selected}
                      reader={reader}
                      refs={selected ? refs : null}
                      actions={actions}
                    />
                  );
                })}
              </div>
            </div>
            <p className="cz-sbx-live sr-only" aria-live="polite">
              {live}
            </p>
            <p className="cz-sbx-notice">{t('site.sandbox.notice')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

interface CardProps {
  uid: string;
  message: SandboxMessage;
  view: View;
  selected: boolean;
  reader: GuestLanguage;
  refs: CardRefs | null;
  actions: CardActions;
}

function SandboxCard({ uid, message, view, selected, reader, refs, actions }: CardProps) {
  const { t } = useTranslation();
  const m = `site.sandbox.messages.${message.key}`;
  const front = view.face === 'front';
  const foreign = message.lang !== reader;

  return (
    <div className="cz-sbx-card" data-message={message.key} hidden={!selected}>
      <div className="cz-sbx-lift" data-face={view.face} data-outcome={view.outcome}>
        <div className="cz-sbx-flipper" data-face={view.face}>
          <article className="cz-sbx-face cz-sbx-face--front" aria-hidden={front ? undefined : true} inert={!front}>
            <CardBar />
            <header className="cz-sbx-thread">
              <span className="cz-sbx-avatar cz-sbx-avatar--thread" aria-hidden="true">
                {message.initials}
              </span>
              <div className="cz-sbx-thread__who">
                <h3 className="cz-sbx-thread__name">{t(`${m}.name`)}</h3>
                <p className="cz-sbx-thread__home">
                  <House aria-hidden="true" />
                  {t(`${m}.property`)}
                </p>
              </div>
              <span className="cz-sbx-channel">{t(`site.sandbox.channels.${message.channel}`)}</span>
            </header>

            <div className="cz-sbx-convo">
              <p className="cz-sbx-by">
                <span className="cz-sbx-by__name">{t(`${m}.name`)}</span> · {t(`${m}.time`)}
              </p>
              <div className="cz-sbx-bubble">
                <Swap count={view.bubbleSwaps}>
                  <p lang={message.lang} hidden={foreign && view.translated}>
                    {t(`${m}.text`)}
                  </p>
                  {foreign ? <Translation lang={reader} text={t(`${m}.translation`)} hidden={!view.translated} /> : null}
                </Swap>
              </div>
              {foreign ? <TranslateToggle on={view.translated} onToggle={actions.toggleTranslate} /> : null}
            </div>

            <div className="cz-sbx-foot">
              <p className="cz-sbx-hint">{t('site.sandbox.front.hint')}</p>
              <button type="button" className="cz-sbx-btn cz-sbx-btn--primary cz-sbx-prepare" onClick={actions.prepare}>
                <Sparkles aria-hidden="true" />
                {t('site.sandbox.actions.prepare')}
              </button>
            </div>
          </article>

          <article className="cz-sbx-face cz-sbx-face--back" aria-hidden={front ? true : undefined} inert={front}>
            <CardBar />
            {message.kind === 'draft' ? (
              <DraftSide uid={uid} message={message} view={view} reader={reader} refs={refs} actions={actions} />
            ) : (
              <TodoSide message={message} reader={reader} refs={refs} actions={actions} />
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

function CardBar() {
  const { t } = useTranslation();
  return (
    <div className="cz-sbx-bar">
      <span className="cz-sbx-label">
        <FlaskConical aria-hidden="true" />
        {t('site.sandbox.label')}
      </span>
    </div>
  );
}

// Remounting the block on every swap replays its half-flip; the first render has nothing to replay, so the server HTML is still.
function Swap({ count, children }: { count: number; children: ReactNode }) {
  return (
    <div key={count} className="cz-sbx-swap" data-swapped={count > 0 ? '' : undefined}>
      {children}
    </div>
  );
}

function Translation({ lang, text, hidden }: { lang: GuestLanguage; text: string; hidden: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="cz-sbx-translation" hidden={hidden}>
      <p className="cz-sbx-translation__label">{t('site.sandbox.draft.translation')}</p>
      <p lang={lang}>{text}</p>
    </div>
  );
}

function TranslateToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="cz-sbx-btn cz-sbx-btn--ghost cz-sbx-translate" onClick={onToggle}>
      <Languages aria-hidden="true" />
      {on ? t('site.sandbox.actions.original') : t('site.sandbox.actions.translate')}
    </button>
  );
}

interface SideProps {
  message: SandboxMessage;
  reader: GuestLanguage;
  refs: CardRefs | null;
  actions: CardActions;
}

function AnotherButton({ refs, onClick }: { refs: CardRefs | null; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button ref={refs?.another} type="button" className="cz-sbx-btn cz-sbx-btn--secondary cz-sbx-another" onClick={onClick}>
      {t('site.sandbox.actions.another')}
    </button>
  );
}

function DraftSide({ uid, message, view, reader, refs, actions }: SideProps & { uid: string; view: View }) {
  const { t } = useTranslation();
  const m = `site.sandbox.messages.${message.key}`;
  const original = t(`${m}.draft`);
  const text = view.text ?? original;
  const edited = text !== original;
  const foreign = message.lang !== reader;
  const fieldId = `${uid}-${message.key}-field`;

  return (
    <div className="cz-sbx-draft" data-outcome={view.outcome}>
      <div className="cz-sbx-draft__dim">
        <h3 ref={refs?.heading} tabIndex={-1} className="cz-sbx-side-title">
          <Sparkles aria-hidden="true" />
          {t('site.sandbox.draft.title')}
        </h3>
        <p className="cz-sbx-meta">
          <span>
            <span className="cz-sbx-meta__label">{t('site.sandbox.draft.situation')}: </span>
            <strong>{t(`${m}.situation`)}</strong>
          </span>
          <span className="cz-sbx-chip cz-sbx-chip--ok">
            <CircleCheck aria-hidden="true" />
            {t('site.sandbox.draft.confidence')}
          </span>
          {edited && !view.editing ? <span className="cz-sbx-chip">{t('site.sandbox.draft.edited')}</span> : null}
        </p>
      </div>

      {view.editing ? (
        <div className="cz-sbx-field">
          <label htmlFor={fieldId} className="cz-sbx-field__label">
            {t('site.sandbox.draft.field')}
          </label>
          <textarea
            ref={refs?.field}
            id={fieldId}
            className="cz-sbx-field__input"
            lang={message.lang}
            rows={6}
            value={text}
            onChange={(event) => actions.write(event.target.value)}
          />
        </div>
      ) : (
        <div className="cz-sbx-box">
          <div className="cz-sbx-draft__dim">
            <Swap count={view.draftSwaps}>
              <p lang={message.lang} hidden={foreign && view.draftTranslated}>
                {text}
              </p>
              {foreign && !edited ? <Translation lang={reader} text={t(`${m}.draftTranslation`)} hidden={!view.draftTranslated} /> : null}
            </Swap>
          </div>
          {view.outcome === 'sent' ? (
            <p className="cz-sbx-stamp" aria-hidden="true">
              <CircleCheck />
              {t('site.sandbox.outcome.sent')}
            </p>
          ) : null}
          {view.outcome === 'discarded' ? (
            <p className="cz-sbx-discarded" aria-hidden="true">
              {t('site.sandbox.outcome.discarded')}
            </p>
          ) : null}
        </div>
      )}

      <div className="cz-sbx-draft__dim">
        {foreign && !edited && !view.editing && view.outcome === 'none' ? (
          <TranslateToggle on={view.draftTranslated} onToggle={actions.toggleDraftTranslate} />
        ) : null}
        <p className="cz-sbx-note">
          <LockKeyhole aria-hidden="true" />
          {t(`${m}.note`)}
        </p>
      </div>

      {view.outcome === 'none' ? (
        <div className="cz-sbx-actions">
          <button type="button" className="cz-sbx-btn cz-sbx-btn--primary" onClick={actions.approve}>
            {t('site.sandbox.actions.approve')}
          </button>
          {view.editing ? null : (
            <button type="button" className="cz-sbx-btn cz-sbx-btn--secondary" onClick={actions.edit}>
              {t('site.sandbox.actions.edit')}
            </button>
          )}
          <button type="button" className="cz-sbx-btn cz-sbx-btn--danger" onClick={actions.reject}>
            {t('site.sandbox.actions.reject')}
          </button>
        </div>
      ) : (
        <div className="cz-sbx-actions">
          <AnotherButton refs={refs} onClick={actions.another} />
        </div>
      )}
    </div>
  );
}

function TodoSide({ message, reader, refs, actions }: SideProps) {
  const { t } = useTranslation();
  const m = `site.sandbox.messages.${message.key}`;
  const foreign = message.lang !== reader;

  return (
    <div className="cz-sbx-todo">
      <div className="cz-sbx-task">
        <p className="cz-sbx-task__kicker">
          <ListTodo aria-hidden="true" />
          {t(`${m}.property`)} · {t(`site.sandbox.channels.${message.channel}`)}
        </p>
        <h3 ref={refs?.heading} tabIndex={-1} className="cz-sbx-side-title cz-sbx-task__title">
          {t('site.sandbox.todo.title')}
        </h3>
        <p className="cz-sbx-task__text">{t('site.sandbox.todo.text')}</p>
        <blockquote className="cz-sbx-task__quote">
          <p className="cz-sbx-task__by">
            {t(`${m}.name`)} · {t(`${m}.time`)}
          </p>
          <p lang={message.lang}>{t(`${m}.text`)}</p>
          {foreign ? (
            <p lang={reader} className="cz-sbx-task__translated">
              {t(`${m}.translation`)}
            </p>
          ) : null}
        </blockquote>
        <ul className="cz-sbx-task__chips">
          <li className="cz-sbx-chip cz-sbx-chip--warn">
            <ShieldAlert aria-hidden="true" />
            {t('site.sandbox.todo.sensitive')}
          </li>
          <li className="cz-sbx-chip">
            <UserRound aria-hidden="true" />
            {t('site.sandbox.todo.mode')}
          </li>
        </ul>
      </div>
      <div className="cz-sbx-actions">
        <AnotherButton refs={refs} onClick={actions.another} />
      </div>
    </div>
  );
}
