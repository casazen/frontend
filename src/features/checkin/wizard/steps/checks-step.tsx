import { CheckCircle2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { WizardResultRow } from '@/components/shared/wizard/wizard-result';
import { Button } from '@/components/ui/button';
import type { CheckInIssue, CheckInWizardState } from '@/types/checkin-wizard.types';
import { FOCUS_PARAM, issueTarget, sortedIssues } from '../lib/checkin-wizard-model';

import { guestLabel, issueSentence } from '../lib/issue-sentence';

interface IssueListProps {
  issues: readonly CheckInIssue[];
  state: CheckInWizardState;
  tone: 'blocking' | 'warning';
  onFix: (issue: CheckInIssue) => void;
}

function IssueList({ issues, state, tone, onFix }: IssueListProps) {
  const { t } = useTranslation();
  return (
    <ul role="list" className="divide-y divide-border" data-testid={`checkin-wizard-issues-${tone}`}>
      {issues.map((issue, index) => {
        const sentence = issueSentence(issue, state, t);
        return (
          <WizardResultRow
            key={`${issue.position ?? 'stay'}-${issue.code}-${issue.field ?? 'none'}-${index}`}
            data-testid="checkin-wizard-issue"
            data-blocking={issue.blocking}
            tone={tone === 'blocking' ? 'fix' : 'check'}
            title={sentence}
            action={
              <Button
                type="button"
                size="sm"
                variant={tone === 'blocking' ? 'ink' : 'outline'}
                aria-label={t('checkin.wizard.checks.fixFor', { problem: sentence })}
                onClick={() => onFix(issue)}
                data-testid="checkin-wizard-issue-fix"
              >
                {t('checkin.wizard.checks.fix')}
              </Button>
            }
          >
            {issue.position === null ? t('checkin.wizard.checks.entireStay') : guestLabel(state, issue.position, t)}
          </WizardResultRow>
        );
      })}
    </ul>
  );
}

/**
 * The checks step: what the checks found on the data of the stay, blocking issues first, each in plain words with a "Fix" that moves to the
 * step of the field, with the field in focus (never to another page). A warning (an expired document, a guest count that differs) may be left
 * as it is: "Continue anyway". With nothing to say: "Everything is in place".
 */
export function ChecksStep({ state }: { state: CheckInWizardState }) {
  const { t } = useTranslation();
  const [, setSearchParams] = useSearchParams();
  const issues = sortedIssues(state.issues);
  const blocking = issues.filter((issue) => issue.blocking);
  const warnings = issues.filter((issue) => !issue.blocking);

  const fix = (issue: CheckInIssue) => {
    const target = issueTarget(issue);
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('step', target.step);
      if (target.fieldId) next.set(FOCUS_PARAM, target.fieldId);
      else next.delete(FOCUS_PARAM);
      return next;
    });
  };

  if (issues.length === 0) {
    return (
      <Alert variant="success" icon={CheckCircle2} title={t('checkin.wizard.checks.allGood')} data-testid="checkin-wizard-checks-ok">
        {t('checkin.wizard.checks.allGoodText')}
      </Alert>
    );
  }

  return (
    <div className="space-y-6" data-testid="checkin-wizard-checks">
      {blocking.length > 0 && (
        <section className="space-y-1" aria-labelledby="checkin-wizard-blocking-title">
          <h3 id="checkin-wizard-blocking-title" className="text-sm font-semibold">
            {t('checkin.wizard.checks.blockingTitle', { count: blocking.length })}
          </h3>
          <p className="text-[13px] text-muted-foreground">{t('checkin.wizard.checks.blockingText')}</p>
          <IssueList issues={blocking} state={state} tone="blocking" onFix={fix} />
        </section>
      )}
      {warnings.length > 0 && (
        <section className="space-y-1" aria-labelledby="checkin-wizard-warnings-title">
          <h3 id="checkin-wizard-warnings-title" className="text-sm font-semibold">
            {t('checkin.wizard.checks.warningsTitle', { count: warnings.length })}
          </h3>
          <p className="text-[13px] text-muted-foreground">{t('checkin.wizard.checks.warningsText')}</p>
          <IssueList issues={warnings} state={state} tone="warning" onFix={fix} />
        </section>
      )}
    </div>
  );
}
