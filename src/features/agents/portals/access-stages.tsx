import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { CopyButton } from '@/components/shared/copy-button';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useAnswerAgentRun, useAskAgentPortalCode, useSendPortalSecret, useTestAgentPortal } from '@/queries/agents.queries';
import type { AgentPortal, AgentPortalSite, AgentPortalSites, AgentSpidConsentInput } from '@/types/agents.types';
import type { AskingRun } from '../agents-model';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays, PanelAlert } from '../components/agent-panel';
import { FactList } from '../components/agent-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { ListLoading } from '../components/list-states';
import { RadioCards } from '../components/radio-cards';
import { AccessField, AgreeBox, SendProblem } from './portal-fields';
import { StageTitle } from './portal-frame';
import { dueDay } from './portal-model';
import { TimeLeft } from './time-left';
import { useTimeLeft } from './use-time-left';
import { usePortalWords } from './use-portal-words';

interface StageProps {
  portal: AgentPortal;
  onClose: () => void;
}

/** «Ricordamelo domani» for a job that waits; without one there is nobody to remind, and the panel closes. */
export function LaterButton({ run, onClose, disabled }: { run: AskingRun | null; onClose: () => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const answer = useAnswerAgentRun();
  // The reminder is an answer to the job: who may not give it only closes the panel.
  const later = run?.question.canAnswer === false ? undefined : run?.question.options.find(({ primary }) => !primary);
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      loading={answer.isPending}
      onClick={() => {
        if (run && later) answer.mutate({ id: run.id, answer: { waitId: run.question.id, option: later.key } }, { onSuccess: onClose });
        else onClose();
      }}
    >
      {later?.label ?? t('agents.portals.later')}
    </Button>
  );
}

export function Checking({ portal, onClose }: StageProps) {
  const { t } = useTranslation();
  return (
    <>
      <StageTitle>{t('agents.portals.checking.title')}</StageTitle>
      <CasaZenSays>{t('agents.portals.checking.text', { site: portal.portalName })}</CasaZenSays>
      <ListLoading testId="agent-portal-checking" />
      <StageFooter><Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button></StageFooter>
    </>
  );
}

interface CodeStageProps extends StageProps {
  run: AskingRun | null;
  onEntered: () => void;
  onGuide: () => void;
}

const CODE_SOURCE: Partial<Record<AgentPortal['accessKind'], string>> = {
  otpSms: 'agents.portals.code.byPhone',
  otpEmail: 'agents.portals.code.byEmail',
  otpApp: 'agents.portals.code.byApp',
  spidAutomatic: 'agents.portals.code.bySpid',
};

const NEW_CODE_PATIENCE = 90_000;

/** The site waits for a code: it is written here, or another one is asked for when the time is over. */
export function CodeStage({ portal, run, onEntered, onGuide, onClose }: CodeStageProps) {
  const { t } = useTranslation();
  const id = useId();
  const [code, setCode] = useState('');
  const [next, setNext] = useState<'ask' | 'alone'>('ask');
  const [asked, setAsked] = useState<{ before: string | null; until: string } | null>(null);
  const askNew = useAskAgentPortalCode();
  const send = useSendPortalSecret((typed: string) => agentsApi.portals.sendCode(portal.id, typed));
  const seconds = useTimeLeft(portal.codeExpiresAt);
  // Until the page of the site waits for the new code, or it took too long and it is better to ask again.
  const patience = useTimeLeft(asked?.until ?? null);
  const asking = askNew.isPending || (asked !== null && asked.before === portal.codeExpiresAt && patience > 0);
  const open = seconds > 0 && !asking;
  // An address or a number of CasaZen where the codes can go: only then it can really read them alone.
  const canReadAlone = (portal.accessKind === 'otpEmail' && portal.codeEmail) || (portal.accessKind === 'otpSms' && portal.codePhone);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const typed = code.trim();
    if (!typed) return;
    setCode('');
    if (!(await send.run(typed))) return;
    if (canReadAlone && next === 'alone') onGuide();
    else onEntered();
  }

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="space-y-5" data-testid="agent-portal-code">
      <StageTitle>{t('agents.portals.code.title')}</StageTitle>
      <CasaZenSays>{t(portal.lastErrorCode === 'portal.code_awaited' ? 'agents.portals.code.awaited' : CODE_SOURCE[portal.accessKind] ?? 'agents.portals.code.bySite')}</CasaZenSays>
      {open ? <SendProblem error={send.error} /> : null}
      {open ? (
        <div className="space-y-2">
          <AccessField kind="code" label={t('agents.portals.field.code')} value={code} onChange={setCode} disabled={send.busy} />
          <TimeLeft seconds={seconds} />
        </div>
      ) : (
        <p role="status" className="rounded-lg bg-warning-soft px-3.5 py-3 text-sm text-warning-foreground" data-testid="agent-portal-code-over">
          {t(asking ? 'agents.portals.code.asking' : 'agents.portals.code.expired')}
        </p>
      )}
      <button
        type="button"
        className={LINK_BUTTON}
        disabled={asking || send.busy}
        onClick={() => askNew.mutate(portal.id, { onSuccess: () => { setCode(''); setAsked({ before: portal.codeExpiresAt, until: new Date(Date.now() + NEW_CODE_PATIENCE).toISOString() }); } })}
      >
        {t('agents.portals.code.another')}
      </button>
      {canReadAlone && open ? (
        <div>
          <p aria-hidden="true" className="mb-2 text-sm font-semibold">{t('agents.portals.code.nextTimes')}</p>
          <RadioCards
            legend={t('agents.portals.code.nextTimes')}
            options={[
              { value: 'ask', title: t('agents.portals.code.askMe'), detail: t('agents.portals.code.askMeHint') },
              { value: 'alone', title: t('agents.portals.youDoIt'), detail: t('agents.portals.code.guideHint') },
            ]}
            value={next}
            onChange={setNext}
            disabled={send.busy}
          />
        </div>
      ) : null}
      <StageFooter>
        <LaterOrCancel run={run} onClose={onClose} disabled={send.busy} />
        <Button type="submit" form={id} disabled={!open || !code.trim()} loading={send.busy}>{t('agents.builder.continue')}</Button>
      </StageFooter>
    </form>
  );
}

function LaterOrCancel({ run, onClose, disabled }: { run: AskingRun | null; onClose: () => void; disabled: boolean }) {
  const { t } = useTranslation();
  return run ? <LaterButton run={run} onClose={onClose} disabled={disabled} /> : <Button type="button" variant="outline" disabled={disabled} onClick={onClose}>{t('agents.cancel')}</Button>;
}

/** «Pensaci tu» for the codes: once, the person tells the site to send them to CasaZen. */
export function CodesGuide({ portal, onDone }: { portal: AgentPortal; onDone: () => void }) {
  const { t } = useTranslation();
  const byEmail = portal.accessKind === 'otpEmail';
  const address = (byEmail ? portal.codeEmail : portal.codePhone) ?? '';
  return (
    <>
      <StageTitle>{t('agents.portals.guide.title')}</StageTitle>
      <CasaZenSays>{t(byEmail ? 'agents.portals.guide.email' : 'agents.portals.guide.phone')}</CasaZenSays>
      <ol className="list-decimal space-y-2 ps-5 text-[15px]">
        <li>{t('agents.portals.guide.open', { site: portal.portalName })}</li>
        <li>{t(byEmail ? 'agents.portals.guide.changeEmail' : 'agents.portals.guide.changePhone')}</li>
        <li>{t('agents.portals.guide.save')}</li>
      </ol>
      <p className="flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-[15px] font-semibold"><span className="min-w-0 flex-1 wrap-anywhere">{address}</span><CopyButton value={address} /></p>
      <StageFooter><Button type="button" onClick={onDone}>{t('agents.builder.finished')}</Button></StageFooter>
    </>
  );
}

interface AccessStageProps extends StageProps {
  site: AgentPortalSite | undefined;
  homes: number;
  run: AskingRun | null;
  canEntrust: boolean;
  opening: boolean;
  onEnter: () => void;
  onEntrust: () => void;
}

/** Only the person can go in. «Entro io» comes first; leaving it to CasaZen is one link below, where it can be done. */
export function AccessStage({ portal, site, homes, run, canEntrust, opening, onEnter, onEntrust, onClose }: AccessStageProps) {
  const { t, i18n } = useTranslation();
  const bySpid = site?.access.includes('spidAutomatic') || portal.accessKind === 'spidAutomatic';
  const due = dueDay(portal.nextNeededAt, i18n.language);
  const facts = [
    ...(due ? [{ term: t('agents.portals.access.due'), value: due }] : []),
    ...(homes > 1 ? [{ term: t('agents.portals.access.accesses'), value: t('agents.portals.access.oneForAll') }] : []),
  ];
  return (
    <>
      <StageTitle>{run?.question.title ?? t('agents.portals.access.title')}</StageTitle>
      <CasaZenSays>{run?.question.detail ?? t('agents.portals.access.text', { site: portal.portalName })}</CasaZenSays>
      {facts.length > 0 ? <FactList facts={facts} /> : null}
      {canEntrust ? <button type="button" className={LINK_BUTTON} disabled={opening} onClick={onEntrust}>{t('agents.portals.access.entrust')}</button> : null}
      <StageFooter>
        <LaterButton run={run} onClose={onClose} disabled={opening} />
        <Button type="button" loading={opening} onClick={onEnter} data-testid="agent-portal-enter">{t(bySpid ? 'agents.portals.access.enterSpid' : 'agents.portals.access.enter')}</Button>
      </StageFooter>
    </>
  );
}

/** The words of the panel are those of this version of the consent. With another version the person reads the text of the server, and agrees to that. */
const SPID_WORDS = 'spid-2026-12-24';

interface SpidStageProps {
  portal: AgentPortal;
  site: AgentPortalSite | undefined;
  sites: AgentPortalSites;
  onSaved: () => void;
  onMyself: () => void;
}

export function SpidStage({ portal, site, sites, onSaved, onMyself }: SpidStageProps) {
  const { t } = useTranslation();
  const { owner } = usePortalWords();
  const id = useId();
  const providers = sites.spidProviders.filter(({ automatic }) => automatic);
  const [provider, setProvider] = useState(providers.length === 1 ? providers[0].key : portal.spidProvider ?? '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isMine, setIsMine] = useState(false);
  const send = useSendPortalSecret((consent: AgentSpidConsentInput) => agentsApi.portals.consentSpid(portal.id, consent));
  const { version, text } = sites.consents.spid;
  const ready = Boolean(provider && username.trim() && password && isMine);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const consent: AgentSpidConsentInput = { consentTextVersion: version, isMine, provider, username: username.trim(), password };
    setPassword('');
    if (await send.run(consent)) onSaved();
  }

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="space-y-5" data-testid="agent-portal-spid">
      <StageTitle>{t('agents.portals.spid.title')}</StageTitle>
      {portal.status === 'blocked' && portal.lastErrorText ? <PanelAlert tone="danger" title={portal.lastErrorText}>{t('agents.portals.password.writeAgain')}</PanelAlert> : null}
      <CasaZenSays>{t('agents.portals.spid.text', { owner: owner(site, portal.portalName) })}</CasaZenSays>
      <SendProblem error={send.error} />
      {providers.length > 1 ? (
        <div>
          <label htmlFor={`${id}-provider`} className="text-sm font-semibold">{t('agents.portals.spid.provider')}</label>
          <Select id={`${id}-provider`} className="mt-1.5 h-11" value={provider} disabled={send.busy} onChange={(event) => setProvider(event.target.value)}>
            <option value="" disabled>{t('agents.portals.spid.chooseProvider')}</option>
            {providers.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
          </Select>
        </div>
      ) : null}
      <AccessField kind="username" label={t('agents.portals.spid.username')} value={username} onChange={setUsername} disabled={send.busy} />
      <AccessField kind="password" label={t('agents.portals.spid.password')} value={password} onChange={setPassword} disabled={send.busy} />
      {version === SPID_WORDS ? (
        <>
          <PanelAlert tone="warning" title={t('agents.portals.spid.personal')}>{t('agents.portals.spid.personalText')}</PanelAlert>
          <AgreeBox title={t('agents.portals.spid.agree')} detail={t('agents.portals.spid.agreeHint')} checked={isMine} onChange={setIsMine} disabled={send.busy} />
        </>
      ) : <AgreeBox title={text} checked={isMine} onChange={setIsMine} disabled={send.busy} />}
      <StageFooter>
        <Button type="button" variant="outline" disabled={send.busy} onClick={onMyself}>{t('agents.portals.spid.myself')}</Button>
        <Button type="submit" form={id} disabled={!ready} loading={send.busy}>{t('agents.portals.spid.authorize')}</Button>
      </StageFooter>
    </form>
  );
}

const STOPPED_TITLE: Readonly<Record<string, string>> = {
  'portal.code_rejected': 'agents.portals.password.codeTitle',
  'portal.account_locked': 'agents.portals.password.lockedTitle',
};

/** The site refused the access: CasaZen did not try twice, and starts again from what is written here. */
export function NewPassword({ portal, run, onSaved, onClose }: StageProps & { run: AskingRun | null; onSaved: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [password, setPassword] = useState('');
  const send = useSendPortalSecret((typed: string) => agentsApi.portals.update(portal.id, { password: typed }));
  const reason = portal.lastErrorCode ?? run?.question.code ?? '';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!password) return;
    const typed = password;
    setPassword('');
    if (await send.run(typed)) onSaved();
  }

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="space-y-5" data-testid="agent-portal-password">
      <StageTitle>{t(STOPPED_TITLE[reason] ?? 'agents.portals.password.title')}</StageTitle>
      <PanelAlert tone="danger" title={t('agents.portals.password.stopped')}>
        {t(reason === 'portal.account_locked' ? 'agents.portals.password.unlock' : reason === 'portal.code_rejected' ? 'agents.portals.password.writeAgain' : 'agents.portals.password.write')}
      </PanelAlert>
      <SendProblem error={send.error} />
      <AccessField kind="password" label={t(reason === 'portal.code_rejected' ? 'agents.portals.field.password' : 'agents.portals.password.new')} value={password} onChange={setPassword} disabled={send.busy} />
      <StageFooter>
        <Button type="button" variant="outline" disabled={send.busy} onClick={onClose}>{t('agents.portals.later')}</Button>
        <Button type="submit" form={id} disabled={!password} loading={send.busy}>{t('agents.portals.password.resume')}</Button>
      </StageFooter>
    </form>
  );
}

export function Problem({ portal, onRetried, onClose }: StageProps & { onRetried: () => void }) {
  const { t } = useTranslation();
  const test = useTestAgentPortal();
  return (
    <>
      <StageTitle>{portal.portalName}</StageTitle>
      <PanelAlert tone="warning" title={portal.lastErrorText ?? t('agents.portals.problem.notTried')}>{t('agents.portals.problem.text')}</PanelAlert>
      <StageFooter>
        <Button type="button" variant="outline" disabled={test.isPending} onClick={onClose}>{t('agents.portals.later')}</Button>
        <Button type="button" loading={test.isPending} onClick={() => test.mutate(portal.id, { onSuccess: onRetried })}>{t('agents.builder.retry')}</Button>
      </StageFooter>
    </>
  );
}
