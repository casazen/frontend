import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getHttpStatus } from '@/lib/api-errors';
import { useAcceptAgentImprovement, useDismissAgentImprovement } from '@/queries/agents.queries';
import type { AgentImprovement, AgentImprovementScore } from '@/types/agents.types';
import { tokenCount } from '../agents-model';
import { agentFlowPath } from '../agents-paths';
import { BeforeAfter, OutcomeRow } from '../builder/builder-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { AgentPanel, CasaZenSays } from '../components/agent-panel';
import { BackToVersion } from '../components/back-to-version';
import { useAgentsBase } from '../use-agents-base';
import { useAgentsOn } from '../use-agents-on';

const RIGHT = { icon: <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />, tone: 'bg-success-soft text-success-foreground' };
const WRONG = { icon: <X aria-hidden="true" className="size-3.5" strokeWidth={3} />, tone: 'bg-danger-soft text-danger-foreground' };

/** Two versions tried on the same cases. Nothing changes until a person says yes, and the version before stays one press away. */
export function ImprovementPanel({ improvement, onClose }: { improvement: AgentImprovement; onClose: () => void }) {
  const accept = useAcceptAgentImprovement();
  const [inUse, setInUse] = useState<number | null>(null);
  if (inUse !== null) return <InUse improvement={improvement} version={inUse} onClose={onClose} />;
  return <Proposal improvement={improvement} accept={accept} onAccepted={setInUse} onClose={onClose} />;
}

function Proposal({ improvement, accept, onAccepted, onClose }: {
  improvement: AgentImprovement;
  accept: ReturnType<typeof useAcceptAgentImprovement>;
  onAccepted: (version: number) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { canWrite } = useAgentsOn();
  const dismiss = useDismissAgentImprovement();
  const [open, setOpen] = useState(false);
  const { id, before, after, cases, changes, saving } = improvement;
  const canDecide = canWrite && improvement.canDecide;
  const busy = accept.isPending || dismiss.isPending;
  const version = (number: number) => t('agents.versions.number', { number });
  const score = ({ right, total }: AgentImprovementScore) => t('agents.improvement.right', { count: right, total });
  const tokens = (count: number) => t('agents.improvement.tokens', { count, value: tokenCount(count, i18n.language) });
  // The flow changed in the meantime, or somebody else already answered: there is nothing left to decide here.
  const over = (error: unknown) => { if (getHttpStatus(error) === 409 || getHttpStatus(error) === 404) onClose(); };

  return (
    <AgentPanel
      title={improvement.title}
      busy={busy}
      onClose={onClose}
      testId="agent-improvement-panel"
      footer={canDecide ? (
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => { dismiss.mutateAsync(id).then(onClose, over); }} data-testid="agent-improvement-dismiss">{t('agents.improvement.notNow')}</Button>
          <Button type="button" disabled={busy} loading={accept.isPending} onClick={() => { accept.mutateAsync(id).then((done) => onAccepted(done.version), over); }} data-testid="agent-improvement-accept">{t('agents.improvement.use', { number: after.version })}</Button>
        </>
      ) : <Button type="button" onClick={onClose}>{t('agents.understood')}</Button>}
    >
      <CasaZenSays>{improvement.text}</CasaZenSays>
      <BeforeAfter labels={{ before: version(before.version), after: version(after.version) }} before={saving ? tokens(saving.before) : score(before)} after={saving ? tokens(saving.after) : score(after)} />
      {cases.length + changes.length > 0 ? (
        <button type="button" className={LINK_BUTTON} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="agent-improvement-cases">
          {t(open ? 'agents.builder.hideCases' : 'agents.improvement.seeCases')}
        </button>
      ) : null}
      {open ? (
        <>
          {changes.length > 0 ? (
            <section aria-label={t('agents.notice.whatChanges')} className="space-y-3">
              <h3 className="font-sans text-[15px] font-semibold tracking-normal">{t('agents.notice.whatChanges')}</h3>
              {changes.map((change, index) => (
                <div key={index} className="space-y-1.5">
                  <p className="text-sm text-(--stone-700) wrap-anywhere">{change.title}</p>
                  <BeforeAfter labels={{ before: version(before.version), after: version(after.version) }} before={change.before} after={change.after} />
                </div>
              ))}
            </section>
          ) : null}
          <ul role="list">
            {cases.map((one, index) => (
              <OutcomeRow
                key={index}
                {...(one.after.right ? RIGHT : WRONG)}
                state={t(one.after.right ? 'agents.test.outcome.ok' : 'agents.test.outcome.fail')}
                title={one.label}
                detail={`${version(before.version)}: ${one.before.text} · ${version(after.version)}: ${one.after.text}`}
              />
            ))}
          </ul>
        </>
      ) : null}
      {canDecide ? null : <p className="text-sm text-(--stone-700)">{t('agents.improvement.readOnly')}</p>}
    </AgentPanel>
  );
}

function InUse({ improvement, version, onClose }: { improvement: AgentImprovement; version: number; onClose: () => void }) {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const { before, flowId, flowName } = improvement;
  return (
    <AgentPanel
      title={t('agents.improvement.inUse', { name: flowName, number: version })}
      onClose={onClose}
      testId="agent-improvement-done"
      footer={(
        <>
          <Button asChild variant="outline"><Link to={agentFlowPath(base, flowId)} onClick={onClose}>{t('agents.builder.seeFlow')}</Link></Button>
          <Button type="button" onClick={onClose}>{t('agents.understood')}</Button>
        </>
      )}
    >
      <CasaZenSays>{t('agents.improvement.watching', { number: before.version })}</CasaZenSays>
      <BackToVersion flowId={flowId} version={before.version} onDone={onClose} />
    </AgentPanel>
  );
}
