import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Monogram } from '@/components/shared/monogram';
import { useOwnerPayouts, useOwnerVersions } from '@/queries/use-owner-accounting';
import type { OwnerPeriodReadiness } from '@/types';
import {
  actionsOf,
  anomaliesOf,
  blockingAnomalies,
  isSettled,
  ownerFinancialPath,
  statementPath,
  type ActionContext,
  type Period,
} from '../owner-accounting-model';
import { useOwnerActions } from '../use-owner-actions';
import { useOwnerFormat } from '../use-owner-format';
import { OwnerActionButtons } from './owner-action-buttons';
import { OwnerActionDialogs } from './owner-action-dialogs';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

interface OwnerCloseRowProps {
  period: Period;
  owner: OwnerPeriodReadiness;
  name: string;
  monthOver: boolean;
}

export function OwnerCloseRow({ period, owner, name, monthOver }: OwnerCloseRowProps) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { money } = useOwnerFormat();
  const hasVersion = owner.latestVersion !== null;
  const versions = useOwnerVersions(period.year, period.month, owner.ownerId, hasVersion);
  const latest = versions.data?.find((version) => version.status !== 'Superseded') ?? null;
  const versionIds = (versions.data ?? []).map((version) => version.id);
  const paid = owner.status !== 'Closed' && (latest?.status === 'Approved' || latest?.status === 'Published');
  const payouts = useOwnerPayouts(owner.ownerId, paid);
  const settled = paid && latest !== null && payouts.isSuccess && isSettled(latest, payouts.data, versionIds);

  const ctx: ActionContext = { period, ownerId: owner.ownerId, ownerName: name, version: latest, versionIds };
  const controller = useOwnerActions(ctx);
  const actions = actionsOf({ status: owner.status, version: latest, isDirty: owner.isDirty, issues: owner.issues, monthOver, settled });
  const waiting = (hasVersion && versions.isPending) || (paid && payouts.isPending);
  const failed = hasVersion && versions.isError;
  const paymentsFailed = paid && payouts.isError;
  const anomalies = anomaliesOf(owner.issues);
  const blocking = blockingAnomalies(owner.issues).length;
  const testId = `row-${owner.ownerId}`;

  return (
    <li id={`owner-${owner.ownerId}`} className="flex scroll-mt-24 flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:justify-between" data-testid="owner-row" data-owner={owner.ownerId} data-status={latest?.status ?? 'none'}>
      <div className="min-w-0 space-y-1">
        <h4 className="flex min-w-0 items-center gap-2.5 break-words text-base font-semibold">
          <Monogram name={name} className="size-8 rounded-lg text-xs" />
          {latest ? (
            <Link to={pathOf(statementPath(latest.id))} className="underline-offset-4 hover:underline" data-testid={`${testId}-open`}>
              {name}
            </Link>
          ) : (
            name
          )}
        </h4>
        <p className="break-words text-sm tabular-nums text-foreground/80" data-testid={`${testId}-state`}>
          {waiting
            ? t('ownerAccounting.row.loading')
            : latest
              ? t('ownerAccounting.row.state', {
                  version: latest.version,
                  status: t(`ownerAccounting.version.status.${latest.status}`),
                  balance: money(latest.closingBalance, latest.currency),
                })
              : t('ownerAccounting.row.noStatement')}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {owner.status === 'Closed' ? <Badge variant="success">{t('ownerAccounting.row.closed')}</Badge> : null}
          {actions.stale ? <Badge variant="warning">{t('ownerAccounting.row.stale')}</Badge> : null}
          {blocking > 0 ? <Badge variant="destructive">{t('ownerAccounting.row.blocking', { count: blocking })}</Badge> : anomalies.length > 0 ? <Badge variant="outline">{t('ownerAccounting.row.warnings', { count: anomalies.length })}</Badge> : null}
          <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
            <Link to={pathOf(ownerFinancialPath(owner.ownerId, period))}>{t('ownerAccounting.row.profile')}</Link>
          </Button>
        </div>
        {failed ? (
          <p role="alert" className="text-sm text-destructive">
            {t('ownerAccounting.row.versionsError')}{' '}
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => void versions.refetch()}>
              {t('shared.errorState.retry')}
            </Button>
          </p>
        ) : null}
        {paymentsFailed ? (
          <p role="alert" className="text-sm text-destructive" data-testid={`${testId}-payments-error`}>
            {t('ownerAccounting.row.paymentsError')}{' '}
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => void payouts.refetch()}>
              {t('shared.errorState.retry')}
            </Button>
          </p>
        ) : null}
      </div>
      {waiting || failed ? null : <OwnerActionButtons actions={actions} busy={controller.generating} onAsk={controller.ask} testId={testId} />}
      <OwnerActionDialogs ctx={ctx} asked={controller.asked} onDismiss={controller.dismiss} generate={controller.generate} generating={controller.generating} />
    </li>
  );
}
