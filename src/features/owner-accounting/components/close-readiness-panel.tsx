import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, RefreshCw, ScanSearch } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { OwnerCloseReadiness, OwnerReadinessIssue } from '@/types';
import {
  CHANNEL_COMMISSIONS_PATH,
  OWNER_ONBOARDING_PATH,
  actionForIssue,
  camelCode,
  groupAnomalies,
  isKnownIssue,
  ownerFinancialPath,
  shortId,
  type AnomalyGroup,
  type CloseSummary,
  type IssueAction,
  type Period,
} from '../owner-accounting-model';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

const VISIBLE_ANOMALIES = 5;

interface CloseReadinessPanelProps {
  readiness: OwnerCloseReadiness;
  summary: CloseSummary;
  period: Period;
  names: ReadonlyMap<string, string>;
  onPost: () => void;
  posting: boolean;
  onFix: (issue: OwnerReadinessIssue, action: Extract<IssueAction, { kind: 'fx' | 'correction' }>) => void;
  onOpenOwner: (ownerId: string) => void;
}

/**
 * The first step of the road: «Controlla il mese» posts the sources of the month (the person's click, never the opening of the page), then how many
 * statements have no blocking anomaly, and every anomaly in words with what resolves it.
 */
export function CloseReadinessPanel({ readiness, summary, period, names, onPost, posting, onFix, onOpenOwner }: CloseReadinessPanelProps) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const groups = groupAnomalies(readiness);
  const shown = showAll ? groups : groups.slice(0, VISIBLE_ANOMALIES);
  const blocking = groups.filter((group) => group.blocking).length;

  return (
    <div className="space-y-6" data-testid="close-readiness">
      <div className="flex flex-col gap-3 rounded-xl bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex min-w-0 items-start gap-2 text-sm text-foreground/80">
          <RefreshCw className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{t('ownerAccounting.journey.steps.check.repeat')}</span>
        </p>
        <Button type="button" loading={posting} onClick={onPost} className="w-full shrink-0 sm:w-auto" data-testid="close-check">
          <ScanSearch className="size-4" aria-hidden="true" />
          {t('ownerAccounting.focus.check')}
        </Button>
      </div>

      {summary.owners > 0 ? (
        <div className="space-y-1">
          <Progress
            value={summary.percent}
            label={t('ownerAccounting.readiness.label')}
            valueText={t('ownerAccounting.readiness.valueText', { ready: summary.ready, owners: summary.owners })}
            tone={summary.percent === 100 ? 'success' : 'default'}
            data-testid="close-readiness-bar"
          />
          <p className="text-sm text-foreground/70" data-testid="close-readiness-percent">
            {t('ownerAccounting.readiness.percent', { percent: summary.percent, ready: summary.ready, owners: summary.owners })}
          </p>
        </div>
      ) : null}

      {groups.length > 0 ? (
        <PlainSection
          title={blocking > 0 ? t('ownerAccounting.anomalies.title') : t('ownerAccounting.journey.steps.check.warningsTitle')}
          count={groups.length}
          data-testid="close-anomalies"
        >
          <ul role="list" className="divide-y divide-border">
            {shown.map((group) => (
              <AnomalyRow key={group.key} group={group} names={names} period={period} onPost={onPost} onFix={onFix} onOpenOwner={onOpenOwner} posting={posting} />
            ))}
          </ul>
          {groups.length > VISIBLE_ANOMALIES ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll((current) => !current)} data-testid="close-anomalies-toggle">
              {showAll ? t('ownerAccounting.anomalies.showLess') : t('ownerAccounting.anomalies.showAll', { count: groups.length })}
            </Button>
          ) : null}
        </PlainSection>
      ) : (
        <p className="flex items-center gap-2 rounded-xl bg-success-soft p-4 text-sm font-medium text-success-foreground" data-testid="close-no-anomalies">
          <CheckCircle2 className="cz-pop size-5 shrink-0" aria-hidden="true" />
          {t('ownerAccounting.journey.steps.check.clean')}
        </p>
      )}
    </div>
  );
}

interface AnomalyRowProps {
  group: AnomalyGroup;
  names: ReadonlyMap<string, string>;
  period: Period;
  onPost: () => void;
  posting: boolean;
  onFix: CloseReadinessPanelProps['onFix'];
  onOpenOwner: CloseReadinessPanelProps['onOpenOwner'];
}

function AnomalyRow({ group, names, period, onPost, posting, onFix, onOpenOwner }: AnomalyRowProps) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { issue } = group;
  const action = actionForIssue(issue);
  const known = isKnownIssue(group.code);
  const key = camelCode(group.code);
  const owner = group.ownerId ? (names.get(group.ownerId) ?? t('ownerAccounting.owner.unnamed', { id: shortId(group.ownerId) })) : t('ownerAccounting.anomalies.wholeMonth');

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between" data-testid="anomaly" data-code={group.code} data-blocking={group.blocking}>
      <div className="min-w-0 space-y-0.5">
        <p className="break-words text-sm text-foreground/70">{owner}</p>
        <p className="break-words font-medium">
          {known ? t(`ownerAccounting.issue.${key}.title`) : t('ownerAccounting.issue.unknown.title', { code: group.code })}
          {group.count > 1 ? <span className="ml-2 text-sm font-normal tabular-nums text-foreground/70" data-testid="anomaly-count">{t('ownerAccounting.anomalies.times', { count: group.count })}</span> : null}
          {!group.blocking ? <span className="ml-2 text-sm font-normal text-foreground/70">{t('ownerAccounting.anomalies.notBlocking')}</span> : null}
        </p>
        <p className="break-words text-sm text-foreground/70">{known ? t(`ownerAccounting.issue.${key}.how`) : t('ownerAccounting.issue.unknown.how')}</p>
      </div>
      <div className="shrink-0">{renderAction(action, group, { t, pathOf, period, onPost, posting, onFix, onOpenOwner })}</div>
    </li>
  );
}

interface ActionEnv {
  t: ReturnType<typeof useTranslation>['t'];
  pathOf: (path: string) => string;
  period: Period;
  onPost: () => void;
  posting: boolean;
  onFix: CloseReadinessPanelProps['onFix'];
  onOpenOwner: CloseReadinessPanelProps['onOpenOwner'];
}

function renderAction(action: IssueAction, group: AnomalyGroup, { t, pathOf, period, onPost, posting, onFix, onOpenOwner }: ActionEnv) {
  const ownerId = group.ownerId;
  switch (action.kind) {
    case 'post':
      return (
        <Button type="button" size="sm" variant="outline" loading={posting} onClick={onPost}>
          {t('ownerAccounting.anomalies.actions.post')}
        </Button>
      );
    case 'fx':
    case 'correction':
      return (
        <Button type="button" size="sm" variant="outline" onClick={() => onFix(group.issue, action)}>
          {t(`ownerAccounting.anomalies.actions.${action.kind}`)}
        </Button>
      );
    case 'profile':
      return group.ownerId ? (
        <Button asChild size="sm" variant="outline">
          <Link to={pathOf(ownerFinancialPath(group.ownerId, period))}>{t('ownerAccounting.anomalies.actions.profile')}</Link>
        </Button>
      ) : null;
    case 'onboarding':
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={OWNER_ONBOARDING_PATH}>{t('ownerAccounting.anomalies.actions.onboarding')}</Link>
        </Button>
      );
    case 'channelRules':
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={CHANNEL_COMMISSIONS_PATH}>{t('ownerAccounting.anomalies.actions.channelRules')}</Link>
        </Button>
      );
    case 'payment':
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={`/app/short-rent/payments/${action.paymentId}`}>{t('ownerAccounting.anomalies.actions.payment')}</Link>
        </Button>
      );
    case 'regenerate':
    case 'prepare':
    case 'approve':
      return ownerId ? (
        <Button type="button" size="sm" variant="outline" onClick={() => onOpenOwner(ownerId)}>
          {t('ownerAccounting.anomalies.actions.row')}
        </Button>
      ) : null;
    default:
      return null;
  }
}
