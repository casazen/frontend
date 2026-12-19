import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Hourglass, Landmark, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { OwnerBulkAction, OwnerCloseReadiness, OwnerPeriodReadiness } from '@/types';
import { OPEN_STATEMENT_GROUPS, ownersIn, statementsBulkAction, suggestedMode, type ChoiceMode, type StatementCounts } from '../../close-journey-model';
import type { OwnerGroup, Period } from '../../owner-accounting-model';
import { useOwnerFormat } from '../../use-owner-format';
import { Disclosure } from '../disclosure';
import { OwnerCloseRow } from '../owner-close-row';
import { ChoiceCards } from './choice-cards';
import { StatementPipeline } from './statement-pipeline';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

const WIRE_TRANSFERS_PATH = '/app/account/wire-transfers';

interface OwnerStepProps {
  readiness: OwnerCloseReadiness;
  period: Period;
  monthOver: boolean;
  nameOf: (ownerId: string) => string;
  onBulk: (action: OwnerBulkAction) => void;
  onNext: () => void;
  counts: StatementCounts;
  focusOwner: string | null;
}

export function StatementsStep({ readiness, period, monthOver, nameOf, onBulk, onNext, counts, focusOwner }: OwnerStepProps) {
  const { t } = useTranslation();
  const left = counts.toPrepare + counts.toVerify + counts.approved;
  const [mode, setMode] = useState<ChoiceMode>(() => (focusOwner ? 'one' : suggestedMode(left)));
  const action = statementsBulkAction(counts);

  return (
    <div className="space-y-6">
      <StatementPipeline counts={counts} />
      {left > 0 ? (
        <>
          <ChoiceCards mode={mode} onMode={setMode} owners={left} action={action} onAll={() => onBulk(action)} testId="statements-choice" />
          {mode === 'one' ? (
            <div className="space-y-6">
              {OPEN_STATEMENT_GROUPS.map((group) => (
                <OwnerGroupList key={group} group={group} owners={ownersIn(readiness, group)} period={period} monthOver={monthOver} nameOf={nameOf} />
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <StepDone text={t('ownerAccounting.journey.steps.statements.allDone')} next={t('ownerAccounting.journey.steps.settle.label')} onNext={onNext} />
      )}
    </div>
  );
}

export function SettleStep({ readiness, period, monthOver, nameOf, onBulk, onNext, counts, focusOwner, onStatements }: OwnerStepProps & { onStatements: () => void }) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { date } = useOwnerFormat();
  const toSettle = ownersIn(readiness, 'published');
  const closed = ownersIn(readiness, 'closed');
  const notReady = counts.toPrepare + counts.toVerify + counts.approved;
  const open = readiness.owners.length - closed.length;
  const [mode, setMode] = useState<ChoiceMode>(() => (monthOver && !focusOwner ? suggestedMode(open) : 'one'));
  const firstDayAfter = date(nextMonthStart(period));

  return (
    <div className="space-y-6">
      {!monthOver ? (
        <p className="flex items-start gap-2 rounded-xl bg-info-soft p-4 text-sm text-info-foreground" data-testid="settle-waits">
          <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{t('ownerAccounting.journey.steps.settle.waits', { day: firstDayAfter })}</span>
        </p>
      ) : null}

      {notReady > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="settle-not-ready">
          <p className="min-w-0 break-words text-sm">{t('ownerAccounting.journey.steps.settle.notReady', { count: notReady })}</p>
          <Button type="button" size="sm" variant="outline" onClick={onStatements} className="shrink-0">
            {t('ownerAccounting.journey.steps.settle.toStatements')}
          </Button>
        </div>
      ) : null}

      {open > 0 && monthOver ? (
        <ChoiceCards mode={mode} onMode={setMode} owners={open} action="Close" onAll={() => onBulk('Close')} testId="settle-choice" />
      ) : null}

      {mode === 'one' || !monthOver ? <OwnerGroupList group="published" owners={toSettle} period={period} monthOver={monthOver} nameOf={nameOf} /> : null}

      {toSettle.length > 1 ? (
        <Link to={pathOf(WIRE_TRANSFERS_PATH)} className="flex min-h-11 items-center gap-3 rounded-xl bg-muted/60 p-3 text-sm hover:bg-muted" data-testid="settle-wires">
          <Landmark className="size-5 shrink-0 text-primary-text" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{t('ownerAccounting.journey.steps.settle.wires')}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}

      {open === 0 && readiness.owners.length > 0 ? <StepDone text={t('ownerAccounting.journey.steps.settle.allDone')} next={t('ownerAccounting.journey.steps.tax.label')} onNext={onNext} /> : null}

      {closed.length > 0 ? (
        <Disclosure title={t('ownerAccounting.journey.closedGroup')} count={closed.length} defaultOpen={closed.some((owner) => owner.ownerId === focusOwner)} data-testid="group-closed">
          <ul role="list" className="grid gap-2">
            {sortByName(closed, nameOf).map((owner) => (
              <OwnerCloseRow key={owner.ownerId} period={period} owner={owner} name={nameOf(owner.ownerId)} monthOver={monthOver} />
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </div>
  );
}

function nextMonthStart({ year, month }: Period): string {
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
}

const sortByName = (owners: readonly OwnerPeriodReadiness[], nameOf: (ownerId: string) => string) => [...owners].sort((a, b) => nameOf(a.ownerId).localeCompare(nameOf(b.ownerId)));

interface OwnerGroupListProps {
  group: OwnerGroup;
  owners: readonly OwnerPeriodReadiness[];
  period: Period;
  monthOver: boolean;
  nameOf: (ownerId: string) => string;
}

function OwnerGroupList({ group, owners, period, monthOver, nameOf }: OwnerGroupListProps) {
  const { t } = useTranslation();
  if (owners.length === 0) return null;

  return (
    <div className="min-w-0 space-y-2" data-testid={`group-${group}`}>
      <h3 className="flex items-center gap-2 text-base font-semibold">
        {group === 'published' ? <Lock className="size-4 text-primary-text" aria-hidden="true" /> : null}
        {t(`ownerAccounting.journey.groups.${group}`)} <span className="text-sm font-semibold tabular-nums text-foreground/70">{owners.length}</span>
      </h3>
      <ul role="list" className="grid gap-2">
        {sortByName(owners, nameOf).map((owner) => (
          <OwnerCloseRow key={owner.ownerId} period={period} owner={owner} name={nameOf(owner.ownerId)} monthOver={monthOver} />
        ))}
      </ul>
    </div>
  );
}

export function StepDone({ text, next, onNext }: { text: string; next?: string; onNext?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-success-soft p-4 text-success-foreground sm:flex-row sm:items-center sm:justify-between" data-testid="journey-step-done">
      <p className="flex min-w-0 items-center gap-2 font-medium">
        <CheckCircle2 className="cz-pop size-6 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{text}</span>
      </p>
      {next && onNext ? (
        <Button type="button" size="sm" onClick={onNext} className="shrink-0" data-testid="journey-step-done-next">
          {t('ownerAccounting.journey.next', { step: next })}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
