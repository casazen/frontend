import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck2, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FinancePeriodLinks } from '@/components/finance/finance-period-links';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { endOfMonth, todayInRome } from '@/lib/stay-dates';
import { ownerAccountingKeys, useAnnualDataset, useCloseReadiness, useF24Record, useOwnerNames, usePostPeriod, useTaxReconciliation } from '@/queries/use-owner-accounting';
import type { OwnerBulkAction, OwnerStatementVersion } from '@/types';
import { BulkCloseDialog } from './components/bulk-close-dialog';
import { CloseReadinessPanel } from './components/close-readiness-panel';
import { DeadlineStrip } from './components/close-journey/deadline-strip';
import { JourneyHero } from './components/close-journey/journey-hero';
import { JourneyStepper } from './components/close-journey/journey-stepper';
import { SettleStep, StatementsStep, StepDone } from './components/close-journey/owner-steps';
import { StepPanel } from './components/close-journey/step-panel';
import { CorrectionDialog } from './components/correction-dialog';
import { FxRateDialog } from './components/fx-rate-dialog';
import { FinanceAdminRequired, OwnerAccountingError } from './components/owner-accounting-error';
import { TaxFilingPanel } from './components/tax-filing-panel';
import { deadlinesOf, isJourneyStep, journeyOf, stepOfOwner, taxFactsOf, type CloseJourney, type JourneyStepId } from './close-journey-model';
import { defaultPeriod, isPeriodOver, messageOf, parsePeriod, periodParam, shiftPeriod, shortId, summarize, type Period } from './owner-accounting-model';
import { useOwnerFormat } from './use-owner-format';
import { useConfigureAction } from '@/features/settings-center/use-configure-action';

/**
 * «Chiusura mensile» of the Amministrazione as a road of four steps (check, statements, pay and close, tax), one panel at a time, each with why it
 * matters and what cannot be undone, and the tax deadlines of the month with their countdown. Opening the page only reads: every change is the
 * person's click, with the confirmation of its dialog.
 */
export function MonthEndClosePage() {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();

  if (!isOrgBillingAdmin(contexts)) {
    return (
      <div className="space-y-4" data-testid="month-end-close-page">
        <PageHeader title={t('ownerAccounting.title')} description={t('ownerAccounting.description')} crumbs="auto" />
        <FinanceAdminRequired />
      </div>
    );
  }
  return <MonthEndCloseBody />;
}

type PageDialog = { kind: 'fx' } | { kind: 'correction'; ownerId: string } | null;

function MonthEndCloseBody() {
  const { t } = useTranslation();
  const configure = useConfigureAction('owners', 'close-configure');
  const { month } = useOwnerFormat();
  const { flags } = useFeatureFlags();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const today = todayInRome();
  const suggested = defaultPeriod(today);
  const period = parsePeriod(params.get('period'), suggested);
  const stepParam = params.get('step');
  const readinessQuery = useCloseReadiness(period.year, period.month);
  const ownersQuery = useOwnerNames();
  const reconciliation = useTaxReconciliation(period.year);
  const monthRow = reconciliation.data?.months.find((row) => row.month === period.month);
  const f24 = useF24Record(period.month, period.year, monthRow?.f24 != null);
  const annual = useAnnualDataset(period.year);
  const post = usePostPeriod();
  const [dialog, setDialog] = useState<PageDialog>(null);
  const [bulk, setBulk] = useState<{ open: boolean; action?: OwnerBulkAction }>({ open: false });
  const [bulkKept, setBulkKept] = useState(false);

  const names = new Map((ownersQuery.data ?? []).map((owner) => [owner.id, `${owner.firstName} ${owner.lastName}`.trim()] as const));
  const readiness = readinessQuery.data;
  const summary = readiness ? summarize(readiness) : null;
  const tax = taxFactsOf(reconciliation.data, period.month, f24.data);
  const journey = readiness && summary ? journeyOf(readiness, summary, tax) : null;
  const deadlines = deadlinesOf({ period, today, tax, reconciliation: reconciliation.data, annual: annual.isSuccess ? annual.data : undefined });
  const monthOver = isPeriodOver(period, today);
  const periodName = month(period.year, period.month);
  const chosen = isJourneyStep(stepParam) ? stepParam : null;
  const selected: JourneyStepId = chosen ?? journey?.suggested ?? 'check';
  const focusOwner = params.get('owner');

  const goTo = (next: Period) => setParams({ period: periodParam(next) });
  const select = (step: JourneyStepId) => setParams({ period: periodParam(period), step }, { replace: true });
  const nameOf = (ownerId: string) => names.get(ownerId) ?? t('ownerAccounting.owner.unnamed', { id: shortId(ownerId) });
  const openBulk = (action?: OwnerBulkAction) => setBulk({ open: true, action });

  const showOwner = (ownerId: string) => {
    const owner = readiness?.owners.find((candidate) => candidate.ownerId === ownerId);
    setParams({ period: periodParam(period), step: owner ? stepOfOwner(owner) : 'statements', owner: ownerId }, { replace: true });
  };

  const loaded = readinessQuery.isSuccess;
  useEffect(() => {
    if (!focusOwner || !loaded) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    document.getElementById(`owner-${focusOwner}`)?.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  }, [focusOwner, selected, loaded]);

  const onPost = async () => {
    try {
      const result = await post.mutateAsync(period);
      toast.success(t('ownerAccounting.post.done', { posted: result.posted, reversed: result.reversed, unchanged: result.unchanged }));
    } catch (error) {
      toast.error(messageOf(error, t));
    }
  };

  const currencyOf = (ownerId: string) => queryClient.getQueryData<OwnerStatementVersion[]>(ownerAccountingKeys.versions(period.year, period.month, ownerId))?.[0]?.currency;
  const lastDay = endOfMonth(`${periodParam(period)}-01`);

  const switcher = (
    <nav aria-label={t('ownerAccounting.period.label')} className="flex items-center gap-2" data-testid="period-switcher">
      <Button type="button" variant="outline" size="icon" aria-label={t('ownerAccounting.period.previous')} onClick={() => goTo(shiftPeriod(period, -1))} data-testid="period-previous">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="min-w-32 text-center text-sm font-medium capitalize" aria-live="polite" data-testid="period-current">
        {periodName}
      </span>
      <Button type="button" variant="outline" size="icon" aria-label={t('ownerAccounting.period.next')} onClick={() => goTo(shiftPeriod(period, 1))} data-testid="period-next">
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );

  const stepContent = (step: JourneyStepId, data: NonNullable<typeof readiness>, current: CloseJourney): ReactNode => {
    const ownerStep = { readiness: data, period, monthOver, nameOf, onBulk: openBulk, counts: current.counts, focusOwner };
    switch (step) {
      case 'check':
        return (
          <CloseReadinessPanel
            readiness={data}
            summary={summarize(data)}
            period={period}
            names={names}
            onPost={() => void onPost()}
            posting={post.isPending}
            onFix={(issue, action) => setDialog(action.kind === 'fx' ? { kind: 'fx' } : issue.ownerId ? { kind: 'correction', ownerId: issue.ownerId } : null)}
            onOpenOwner={showOwner}
          />
        );
      case 'statements':
        return <StatementsStep {...ownerStep} onNext={() => select('settle')} />;
      case 'settle':
        return <SettleStep {...ownerStep} onNext={() => select('tax')} onStatements={() => select('statements')} />;
      case 'tax':
        return (
          <div className="space-y-6">
            {current.steps[3].state === 'done' && current.monthDone ? <StepDone text={t('ownerAccounting.journey.steps.tax.allDone')} /> : null}
            <TaxFilingPanel period={period} nested />
          </div>
        );
    }
  };

  let content: ReactNode;
  if (readinessQuery.isPending) {
    content = (
      <div data-testid="month-loading">
        <SkeletonCard lines={4} label={t('ownerAccounting.loading')} />
      </div>
    );
  } else if (readinessQuery.isError || !readiness || !summary || !journey) {
    content = <OwnerAccountingError error={readinessQuery.error} title={t('ownerAccounting.loadError')} onRetry={() => void readinessQuery.refetch()} />;
  } else {
    content = (
      <div className="space-y-4">
        <JourneyHero journey={journey} periodName={periodName} selected={selected} onGo={select} />
        <DeadlineStrip deadlines={deadlines} bell={flags.ownerCloseDeadlineAlerts} onOpen={() => select('tax')} />
        <JourneyStepper steps={journey.steps} selected={selected} onSelect={select} />
        <StepPanel step={selected} onSelect={select} focusOnChange={chosen !== null}>
          {stepContent(selected, readiness, journey)}
        </StepPanel>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="month-end-close-page">
      <PageHeader
        title={t('ownerAccounting.title')}
        icon={CalendarCheck2}
        crumbs="auto"
        action={switcher}
        secondary={[
          ...(summary && summary.owners > 0 ? [{ label: t('ownerAccounting.bulk.open'), icon: Users, onClick: () => openBulk(), testId: 'bulk-open' }] : []),
          ...(configure ? [configure] : []),
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        {readiness && !readinessQuery.isError ? <FinancePeriodLinks from="close" period={period} /> : null}
        {period.year === suggested.year && period.month === suggested.month ? null : (
          <p className="text-sm text-foreground/70">
            <Button type="button" variant="link" className="h-auto p-0" onClick={() => goTo(suggested)} data-testid="period-suggested">
              {t('ownerAccounting.period.backToSuggested', { period: month(suggested.year, suggested.month) })}
            </Button>
          </p>
        )}
      </div>
      {content}
      {dialog?.kind === 'fx' ? <FxRateDialog open onOpenChange={(open) => !open && setDialog(null)} defaultDate={lastDay > today ? today : lastDay} /> : null}
      {dialog?.kind === 'correction' ? (
        <CorrectionDialog open onOpenChange={(open) => !open && setDialog(null)} ownerId={dialog.ownerId} ownerName={nameOf(dialog.ownerId)} currency={currencyOf(dialog.ownerId)} />
      ) : null}
      {bulkKept || (bulk.open && readiness && summary) ? (
        <BulkCloseDialog
          open={bulk.open}
          onOpenChange={(open) => setBulk((current) => ({ ...current, open }))}
          onKeepChange={setBulkKept}
          period={period}
          readiness={readiness}
          summary={summary ?? undefined}
          monthOver={monthOver}
          nameOf={nameOf}
          initialAction={bulk.action}
        />
      ) : null}
    </div>
  );
}
