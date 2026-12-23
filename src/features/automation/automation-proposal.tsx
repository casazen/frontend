import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Minus, RefreshCw, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { formatMoney } from '@/lib/money-format';
import { useAutomationProposals, useRunHostAutomation } from '@/queries/use-host-automations';
import type { HostAutomationProposal } from '@/types/host-automation.types';
import { HOST_KIND_OF, isWithoutAi, type HostKind } from './automation-model';
import { isDone, startedText } from './host-automation-model';

const GOOD_REASONS = ['dates_free', 'price_at_list', 'rating_good'];

/** What the automation prepared for this very work, if any: the booking, or the version of the document of the owner. */
export function useAutomationProposal(kind: HostKind, subjectId: string | null | undefined): HostAutomationProposal | undefined {
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const proposals = useAutomationProposals(Boolean(subjectId) && flags.dashboardTodayCards && hasPermission('short-rent', 'property.write'));
  return (Array.isArray(proposals.data) ? proposals.data : []).find((item) => item.kind === HOST_KIND_OF[kind] && item.subjectId === subjectId);
}

interface AutomationProposalProps {
  kind: HostKind;
  subjectId: string | null | undefined;
  /** Puts the prepared reply in the field of the panel: a request is answered there, by a person. */
  onUseText?: (text: string) => void;
  /** The message left. */
  onSent?: () => void;
}

/** «Pronto da confermare»: the work the automation prepared and left to the person. Draws nothing when there is none. */
export function AutomationProposal({ kind, subjectId, onUseText, onSent }: AutomationProposalProps) {
  const { t, i18n } = useTranslation();
  const proposal = useAutomationProposal(kind, subjectId);
  const run = useRunHostAutomation();
  const [problem, setProblem] = useState<string | null>(null);
  if (!proposal) return null;
  const Icon = isWithoutAi(kind) ? RefreshCw : Sparkles;
  const request = kind === 'requests';
  const send = () => {
    setProblem(null);
    run.mutate({ kind: proposal.kind, subjectId: proposal.subjectId, send: true }, {
      onSuccess: (result) => { if (isDone(result)) onSent?.(); else setProblem(startedText(result, t)); },
      onError: (error) => setProblem(getProblemMessage(error, t) ?? t('automationMore.started.unknown')),
    });
  };
  return (
    <section className="space-y-3 rounded-lg border p-4" data-testid="automation-proposal" data-kind={kind}>
      <h3 className="flex items-center gap-2 font-semibold">
        <Icon aria-hidden="true" className="size-4.5 shrink-0" />
        {t(request ? (proposal.recommended ? 'automationMore.proposal.accept' : 'automationMore.proposal.decide') : 'automationMore.proposal.ready')}
      </h3>
      {proposal.reasons.length > 0 ? (
        <ul role="list" className="space-y-1.5 text-sm">
          {proposal.reasons.map((reason) => {
            const good = GOOD_REASONS.includes(reason);
            const Mark = good ? Check : Minus;
            return <li key={reason} className="flex items-start gap-2"><Mark aria-hidden="true" className={good ? 'mt-0.5 size-4 shrink-0 text-success-foreground' : 'mt-0.5 size-4 shrink-0 text-muted-foreground'} />{t([`automationMore.reason.${reason}`, 'automationMore.case.other'])}</li>;
          })}
        </ul>
      ) : null}
      {proposal.amount !== null ? <p className="text-sm">{t('automationMore.proposal.amount', { amount: formatMoney(proposal.amount, proposal.currency, i18n.language, t) })}</p> : null}
      {proposal.text ? <p className="rounded-md bg-muted p-3 text-sm whitespace-pre-line wrap-anywhere">{proposal.text}</p> : null}
      {problem ? <Alert variant="danger">{problem}</Alert> : null}
      {request ? (
        proposal.text && onUseText ? <Button type="button" variant="outline" className="min-h-11" onClick={() => onUseText(proposal.text)}>{t('automationMore.proposal.use')}</Button> : null
      ) : <Button type="button" className="min-h-11" loading={run.isPending} onClick={send} data-testid="automation-proposal-send">{t('automationMore.proposal.send')}</Button>}
    </section>
  );
}
