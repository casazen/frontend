import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAgentRun, useUpdateAgentPortal } from '@/queries/agents.queries';
import type { AgentPortal } from '@/types/agents.types';
import { isAsking, isOpenRun, type AskingRun } from '../agents-model';
import { AGENTS_PATH, agentRunPath } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays, PanelAlert } from '../components/agent-panel';
import { receiptOf } from '../results/proof-model';
import { useAgentsOn } from '../use-agents-on';
import { AgreeBox, ResultList, ResultRow } from './portal-fields';
import { StageTitle } from './portal-frame';
import { filedMonth, monthOf, sentence } from './portal-model';
import { usePortalWords } from './use-portal-words';

interface OutcomeProps {
  portal: AgentPortal;
  onClose: () => void;
}

/** What the trial found on the site: the access, the homes, and what is already there. */
export function Connected({ portal, onClose }: OutcomeProps) {
  const { t } = useTranslation();
  const { period } = usePortalWords();
  const { builder } = useAgentsOn();
  const openPanel = useAgentsStore((store) => store.open);
  const update = useUpdateAgentPortal();
  const submits = portal.operations.filter(({ kind }) => kind === 'submit');
  const [allowed, setAllowed] = useState<readonly string[]>(() => submits.filter((operation) => operation.allowed).map(({ key }) => key));
  const changed = submits.some(({ key, allowed: before }) => before !== allowed.includes(key));
  const { report } = portal;
  const found = report?.found.length ?? 0;
  const missing = report?.missing.map(({ name }) => name).join(', ');
  const reads = portal.operations.find(({ kind }) => kind === 'read');

  const save = () => {
    const others = portal.operations.filter((operation) => operation.kind === 'read' && operation.allowed).map(({ key }) => key);
    update.mutate({ id: portal.id, allowedOperations: [...others, ...allowed] }, { onSuccess: onClose });
  };
  return (
    <>
      <StageTitle>{t('agents.portals.result.title')}</StageTitle>
      <ResultList>
        <ResultRow ok title={t('agents.portals.result.entered')} detail={t(portal.hasCredentials ? 'agents.portals.result.saved' : 'agents.portals.result.byYou')} />
        {report && (found > 0 || missing) ? (
          <ResultRow
            ok={!missing}
            title={t('agents.portals.result.homes', { count: found })}
            detail={missing ? t('agents.portals.result.missing', { names: missing }) : report.unknown > 0 ? t('agents.portals.result.unknown', { count: report.unknown }) : t('agents.portals.result.same')}
          />
        ) : null}
        {report?.checks.map((check) => (
          <ResultRow
            key={check.operation}
            ok={check.ok}
            title={check.period ? t('agents.portals.result.readOf', { name: check.name, period: period(check.period) }) : check.name}
            detail={check.ok ? t('agents.portals.result.readOk') : check.reason}
          />
        ))}
      </ResultList>
      {submits.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">{t('agents.portals.result.canSend')}</legend>
          {submits.map(({ key, name }) => (
            <AgreeBox key={key} title={name} detail={t('agents.portals.result.asksFirst')} checked={allowed.includes(key)} disabled={update.isPending}
              onChange={(checked) => setAllowed(checked ? [...allowed, key] : allowed.filter((one) => one !== key))} />
          ))}
        </fieldset>
      ) : null}
      <p className="text-[15px]">{t(builder && reads ? 'agents.portals.result.handOver' : 'agents.portals.result.usable')}</p>
      <StageFooter>
        {changed ? <Button type="button" loading={update.isPending} onClick={save}>{t('agents.activate')}</Button> : (
          <>
            <Button type="button" variant={builder && reads ? 'outline' : 'default'} onClick={onClose}>{t('agents.understood')}</Button>
            {builder && reads ? (
              <Button type="button" onClick={() => openPanel({ kind: 'build', request: { intent: 'new', text: t('agents.portals.result.everyEvening', { name: reads.name, site: portal.portalName }) } })}>{t('agents.handOver')}</Button>
            ) : null}
          </>
        )}
      </StageFooter>
    </>
  );
}

/** The access was the only thing missing: from here the job goes on alone, and the panel says how it ended. */
export function JobAfterAccess({ portal, run: asked, dueBefore, homes, onClose }: OutcomeProps & { run: AskingRun; dueBefore: string | null; homes: number }) {
  const { t, i18n } = useTranslation();
  const run = useAgentRun(asked.id).data;
  const path = agentRunPath(AGENTS_PATH, asked.id);
  const see = (label: string, only = false) => <Button asChild variant={only ? 'default' : 'outline'}><Link to={path} onClick={onClose}>{label}</Link></Button>;
  const understood = <Button type="button" onClick={onClose}>{t('agents.understood')}</Button>;
  const waitsForThis = run?.question?.id === asked.question.id;

  if (run && isAsking(run) && !waitsForThis) {
    return (
      <>
        <StageTitle>{t('agents.portals.after.yourYes')}</StageTitle>
        <CasaZenSays>{run.question.title}</CasaZenSays>
        <StageFooter><Button type="button" variant="outline" onClick={onClose}>{t('agents.portals.later')}</Button>{see(t('agents.question.see'), true)}</StageFooter>
      </>
    );
  }
  if (run && (run.status === 'failed' || run.status === 'handedOver' || run.status === 'cancelled')) {
    return (
      <>
        <StageTitle>{t('agents.portals.after.stopped')}</StageTitle>
        <PanelAlert tone="warning" title={run.steps.at(-1)?.title ?? t('agents.run.notReached')}>{run.steps.at(-1)?.detail ?? t('agents.run.notReachedText')}</PanelAlert>
        <StageFooter>{see(t('agents.person.seeJob'))}{understood}</StageFooter>
      </>
    );
  }
  if (!run || isOpenRun(run.status)) {
    return (
      <>
        <StageTitle>{t('agents.portals.result.entered')}</StageTitle>
        <CasaZenSays>{t('agents.portals.after.goesOn')}</CasaZenSays>
        <StageFooter>{see(t('agents.person.seeJob'))}{understood}</StageFooter>
      </>
    );
  }

  const next = portal.nextNeededAt;
  const nextMonth = next ? monthOf(next.slice(0, 10), i18n.language) : '';
  // The site moves the next day only after a filing: the month that was due is then the one that is done.
  const filed = dueBefore !== null && next !== null && next > dueBefore;
  const done = run.steps.filter(({ kind, outcome }) => kind === 'browser' && outcome === 'ok');
  const receipts = run.steps.some(({ proof }) => proof.some((one) => receiptOf(one)));
  return (
    <>
      <StageTitle>{filed ? t('agents.portals.after.monthDone', { month: sentence(monthOf(filedMonth(dueBefore), i18n.language)) }) : t('agents.portals.after.done')}</StageTitle>
      <ResultList>
        {filed && homes > 0 ? <ResultRow ok title={t('agents.portals.after.homesSent', { count: homes })} detail={t('agents.portals.after.allAccepted', { count: homes })} />
          : done.map(({ number, title, detail }) => <ResultRow key={number} ok title={title} detail={detail} />)}
        {receipts ? <ResultRow ok title={t('agents.portals.after.receipts')} detail={t('agents.portals.after.receiptsWhere')} /> : null}
      </ResultList>
      {next ? <p className="text-[15px]">{t('agents.portals.after.next', { month: nextMonth, context: /^a/i.test(nextMonth) ? 'vowel' : undefined })}</p> : null}
      <StageFooter>{see(t(receipts ? 'agents.portals.after.seeReceipts' : 'agents.person.seeJob'))}{understood}</StageFooter>
    </>
  );
}
