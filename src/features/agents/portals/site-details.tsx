import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAgentPortalAccesses, useRemoveAgentPortal, useRevokeAgentPortal, useStopAgentPortalSpid, useTestAgentPortal, useUpdateAgentPortal } from '@/queries/agents.queries';
import { useOrgMembers } from '@/queries/use-org-team';
import type { AgentPortal, AgentPortalAccess, AgentPortalSite } from '@/types/agents.types';
import { momentText } from '../agents-model';
import { StageFooter } from '../builder/builder-parts';
import { PanelAlert } from '../components/agent-panel';
import { FactList } from '../components/agent-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { ListLoading } from '../components/list-states';
import { useAgentText } from '../use-agent-text';
import { useAgentAccess } from '../use-agents-base';
import { AgreeBox } from './portal-fields';
import { StageTitle } from './portal-frame';
import { dueDay, homesCount, homesToAdd, stageOf, waitsForOffice, type PortalHome } from './portal-model';

const SHOWN = 5;

interface SiteDetailsProps {
  portal: AgentPortal;
  site: AgentPortalSite | undefined;
  homes: readonly PortalHome[];
  /** The access is of somebody else: only they can change it. */
  ofSomebodyElse: boolean;
  onResume: () => void;
  opening: boolean;
  onEnter: () => void;
  onConnectAgain: () => void;
  onClose: () => void;
}

/** A connected site: who gave the access, what CasaZen may do with it, every time it went in, and how to stop. */
export function SiteDetails({ portal, site, homes, ofSomebodyElse, onResume, opening, onEnter, onConnectAgain, onClose }: SiteDetailsProps) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const { canWrite } = useAgentAccess();
  const test = useTestAgentPortal();
  const update = useUpdateAgentPortal();
  const remove = useRemoveAgentPortal();
  const stopSpid = useStopAgentPortalSpid();
  const [stopping, setStopping] = useState(false);
  const canChange = canWrite && !ofSomebodyElse;
  const closed = portal.status === 'revoked';
  const connected = portal.status === 'connected';
  const newHomes = homesToAdd(portal, homes, site);
  const moment = (instant: string) => say(momentText(instant, i18n.language));
  const due = dueDay(portal.nextNeededAt, i18n.language);
  const stage = stageOf(portal);

  return (
    <div className="space-y-6" data-testid="agent-portal-details">
      <StageTitle>{portal.label}</StageTitle>
      {closed ? <PanelAlert tone="warning" title={t('agents.portals.details.closed')}>{t('agents.portals.details.closedText')}</PanelAlert>
        : portal.status === 'testing' || connected ? null
          : <PanelAlert tone="warning" title={portal.lastErrorText ?? t(`agents.portals.status.${portal.status}`)}>{waitsForOffice(portal) ? t('agents.portals.connect.arrived') : undefined}</PanelAlert>}
      <FactList facts={[
        { term: t('agents.portals.details.status'), value: t(`agents.portals.status.${portal.status}`) },
        { term: t('agents.portals.details.access'), value: t(`agents.portals.accessKind.${portal.accessKind}`) },
        { term: t('agents.portals.letter.homes'), value: homesCount(portal, homes, site) },
        ...(portal.holder ? [{ term: t('agents.portals.details.holder'), value: portal.holder.name }] : []),
        ...(portal.lastCheckAt ? [{ term: t('agents.portals.details.lastCheck'), value: moment(portal.lastCheckAt) }] : []),
        ...(due && !closed ? [{ term: t('agents.portals.details.nextDue'), value: due }] : []),
      ]} />
      {ofSomebodyElse && portal.holder && !closed ? <p role="note" className="rounded-lg bg-(--stone-100) px-3.5 py-3 text-sm">{t('agents.portals.details.onlyHolder', { name: portal.holder.name })}</p> : null}

      {closed || !canChange || newHomes.length === 0 ? null : (
        <div className="rounded-lg border px-3.5 py-3">
          <p className="text-sm font-semibold">{t('agents.portals.details.newHomes', { count: newHomes.length })}</p>
          <p className="text-sm text-(--stone-700) wrap-anywhere">{newHomes.map(({ name }) => name).join(', ')}</p>
          <Button type="button" variant="outline" className="mt-2 min-h-11" loading={update.isPending} onClick={() => update.mutate({ id: portal.id, propertyIds: [...(portal.propertyIds ?? []), ...newHomes.map(({ id }) => id)] })}>{t('agents.portals.details.addHomes')}</Button>
        </div>
      )}

      {closed ? null : <Works portal={portal} disabled={!canChange || update.isPending} onChange={(allowedOperations) => update.mutate({ id: portal.id, allowedOperations })} />}
      {closed || !canChange ? null : <Delegate portal={portal} busy={update.isPending} onChange={(delegateUserId) => update.mutate({ id: portal.id, delegateUserId })} />}
      {portal.accessKind === 'spidAutomatic' && !closed ? (
        <div className="rounded-lg border px-3.5 py-3">
          <p className="text-sm font-semibold">{t('agents.portals.details.spidOn')}</p>
          <p className="text-sm text-(--stone-700)">{t('agents.portals.details.spidOnText')}</p>
          {canChange ? <Button type="button" variant="outline" className="mt-2 min-h-11" loading={stopSpid.isPending} onClick={() => stopSpid.mutate(portal.id)}>{t('agents.portals.spid.myself')}</Button> : null}
        </div>
      ) : null}
      <History id={portal.id} moment={moment} />

      <StageFooter>
        {!canWrite ? <Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button> : closed ? (
          <>
            <Button type="button" variant="outline" loading={remove.isPending} onClick={() => remove.mutate(portal.id, { onSuccess: onClose })}>{t('agents.portals.details.forget')}</Button>
            <Button type="button" disabled={remove.isPending} onClick={onConnectAgain}>{t('agents.portals.details.again')}</Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={() => setStopping(true)} data-testid="agent-portal-stop">{t('agents.portals.stop.action')}</Button>
            {ofSomebodyElse ? null : connected && portal.accessKind === 'assisted' ? <Button type="button" loading={opening} onClick={onEnter}>{t('agents.portals.access.enter')}</Button>
              : connected ? <Button type="button" variant="outline" loading={test.isPending} onClick={() => test.mutate(portal.id, { onSuccess: onResume })}>{t('agents.portals.details.test')}</Button>
                : <Button type="button" onClick={onResume}>{t(`agents.portals.resume.${stage}`)}</Button>}
          </>
        )}
      </StageFooter>
      <StopSite portal={stopping ? portal : null} onClose={() => setStopping(false)} />
    </div>
  );
}

/** «Smetti»: the site is closed at once, and what was given for it is deleted. */
export function StopSite({ portal, onClose }: { portal: AgentPortal | null; onClose: () => void }) {
  const { t } = useTranslation();
  const revoke = useRevokeAgentPortal();
  return (
    <ConfirmationDialog
      open={portal !== null}
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={t('agents.portals.stop.title', { site: portal?.label })}
      description={t('agents.portals.stop.text')}
      confirmLabel={t('agents.portals.stop.action')}
      variant="destructive"
      isLoading={revoke.isPending}
      onConfirm={async () => { if (portal) await revoke.mutateAsync(portal.id); }}
    />
  );
}

function Works({ portal, disabled, onChange }: { portal: AgentPortal; disabled: boolean; onChange: (allowed: string[]) => void }) {
  const { t } = useTranslation();
  if (portal.operations.length === 0) return null;
  const allowed = portal.operations.filter((operation) => operation.allowed).map(({ key }) => key);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[15px] font-semibold">{t('agents.portals.details.works')}</legend>
      {portal.operations.map(({ key, name, kind, allowed: on }) => (
        <AgreeBox key={key} title={name} detail={t(kind === 'submit' ? 'agents.portals.result.asksFirst' : 'agents.portals.details.onlyReads')} checked={on} disabled={disabled}
          onChange={(checked) => onChange(checked ? [...allowed, key] : allowed.filter((one) => one !== key))} />
      ))}
    </fieldset>
  );
}

function Delegate({ portal, busy, onChange }: { portal: AgentPortal; busy: boolean; onChange: (userId: string) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const { canManage } = useAgentAccess();
  const members = useOrgMembers(canManage);
  const people = (members.data?.items ?? []).filter(({ userId, status }) => status === 'Active' && userId !== portal.holder?.id);
  if (people.length === 0 && !portal.delegate) return null;
  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-semibold">{t('agents.portals.details.delegate')}</label>
      <p id={`${id}-hint`} className="text-sm text-(--stone-700)">{t('agents.portals.details.delegateHint')}</p>
      <Select id={id} aria-describedby={`${id}-hint`} className="mt-1.5 h-11" value={portal.delegate?.id ?? ''} disabled={busy} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t('agents.portals.details.nobody')}</option>
        {portal.delegate && !people.some(({ userId }) => userId === portal.delegate?.id) ? <option value={portal.delegate.id}>{portal.delegate.name}</option> : null}
        {people.map(({ userId, firstName, lastName, email }) => <option key={userId} value={userId}>{`${firstName} ${lastName}`.trim() || email}</option>)}
      </Select>
    </div>
  );
}

const OUTCOME_TONE: Record<AgentPortalAccess['outcome'], string> = {
  ok: 'bg-success-foreground', rejected: 'bg-danger-foreground', failed: 'bg-danger-foreground', needsPerson: 'bg-warning-foreground',
};

function History({ id, moment }: { id: string; moment: (instant: string) => string }) {
  const { t } = useTranslation();
  const headingId = useId();
  const accesses = useAgentPortalAccesses(id);
  const [all, setAll] = useState(false);
  const rows = accesses.data ?? [];
  return (
    <section aria-labelledby={headingId} data-testid="agent-portal-history">
      <h3 id={headingId} className="mb-2 font-sans text-[15px] font-semibold tracking-normal">{t('agents.portals.history.title')}</h3>
      {accesses.isPending ? <ListLoading testId="agent-portal-history-loading" /> : accesses.isError ? (
        <ErrorState title={t('agents.portals.history.loadError')} error={accesses.error} onRetry={() => void accesses.refetch()} testId="agent-portal-history-error" />
      ) : rows.length === 0 ? <p className="text-sm text-(--stone-700)">{t('agents.portals.history.none')}</p> : (
        <ul role="list" className="divide-y divide-(--stone-100)">
          {(all ? rows : rows.slice(0, SHOWN)).map((access) => (
            <li key={access.id} className="flex gap-2.5 py-2.5 text-sm">
              <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', OUTCOME_TONE[access.outcome])} />
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{access.text}</p>
                <p className="text-[13px] text-(--stone-700)">{[moment(access.at), access.by?.name ?? 'CasaZen'].join(' · ')}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > SHOWN && !all ? <button type="button" className={LINK_BUTTON} onClick={() => setAll(true)}>{t('agents.portals.history.all', { total: rows.length })}</button> : null}
    </section>
  );
}
