import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { cn } from '@/lib/utils';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useApplyCalendarChange, usePreviewCalendarChange } from '@/queries/use-calendar-changes';
import type { CalendarChange } from '@/types/calendar-changes.types';
import { BulkChangeDone } from './components/bulk-change-done';
import { ChangesStep, PeriodStep, PropertiesStep, SummaryStep } from './components/bulk-change-steps';
import {
  BULK_CHANGE_STEP,
  changedDaysOf,
  completePreview,
  changesStepSchema,
  emptyBulkChange,
  firstInvalidStep,
  periodStepSchema,
  propertiesStepSchema,
  toChangeRequest,
  type BulkChangeValues,
} from './lib/bulk-change-model';

const CALENDAR_PATH = '/app/short-rent/bookings/calendar';

const BULK_DRAFT_ID = 'calendar-bulk';
const BULK_DRAFT_VERSION = 2;

function previewReady(preview: ReturnType<typeof usePreviewCalendarChange>, values: BulkChangeValues) {
  return firstInvalidStep(values) === null && preview.isSuccess && completePreview(preview.data, values.propertyIds)
    && changedDaysOf(preview.data) > 0 && JSON.stringify(preview.variables) === JSON.stringify(toChangeRequest(values));
}

type BulkChangeResult = CalendarChange;

export function BulkChangeWizard({ exitTo = CALENDAR_PATH }: { exitTo?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const apply = useApplyCalendarChange();
  const preview = usePreviewCalendarChange();
  const submitting = useRef(false);
  const [defaults] = useState(() => emptyBulkChange());
  const inPanel = useFeatureFlags().flags.plannerCompact;
  const phonePanel = useMediaQuery(PHONE_QUERY) && inPanel;
  const nextLabel = phonePanel ? t('planner.bulk.next') : undefined;
  const saveAndExit = (
    <Button type="button" variant="ghost" className={cn('min-h-11', inPanel && 'max-md:hidden')} disabled={apply.isPending} onClick={() => navigate(exitTo)} data-testid="bulk-save-and-exit">
      {t('booking.calendar.bulk.saveAndExit')}
    </Button>
  );

  const stepsFor = (values: BulkChangeValues): WizardStep<BulkChangeValues>[] => [
    {
      id: BULK_CHANGE_STEP.properties,
      label: t('booking.calendar.bulk.steps.properties.label'),
      title: t('booking.calendar.bulk.steps.properties.title'),
      purpose: t('booking.calendar.bulk.steps.properties.purpose'),
      nextLabel,
      schema: propertiesStepSchema,
      render: () => <PropertiesStep />,
    },
    {
      id: BULK_CHANGE_STEP.period,
      label: t('booking.calendar.bulk.steps.period.label'),
      title: t('booking.calendar.bulk.steps.period.title'),
      purpose: t('booking.calendar.bulk.steps.period.purpose'),
      nextLabel,
      schema: periodStepSchema,
      render: () => <PeriodStep />,
    },
    {
      id: BULK_CHANGE_STEP.changes,
      label: t('booking.calendar.bulk.steps.changes.label'),
      title: t('booking.calendar.bulk.steps.changes.title'),
      purpose: t('booking.calendar.bulk.steps.changes.purpose'),
      nextLabel,
      schema: changesStepSchema,
      render: () => <ChangesStep />,
    },
    {
      id: BULK_CHANGE_STEP.summary,
      label: t('booking.calendar.bulk.steps.summary.label'),
      title: t('booking.calendar.bulk.steps.summary.title'),
      purpose: t('booking.calendar.bulk.steps.summary.purpose'),
      nextDisabled: !previewReady(preview, values) || apply.isPending,
      render: () => <SummaryStep preview={preview} />,
    },
  ];

  return (
    <WizardShell<BulkChangeValues, BulkChangeResult>
      id={BULK_DRAFT_ID}
      steps={stepsFor(defaults)}
      stepsFor={stepsFor}
      defaultValues={defaults}
      finishLabel={!phonePanel && preview.isSuccess && completePreview(preview.data, preview.variables.propertyIds)
        ? t('priceReview.confirm', { count: changedDaysOf(preview.data) }) : t('booking.calendar.bulk.apply')}
      finishFailedMessage={t('booking.calendar.bulk.applyFailed')}
      onFinish={async (values) => {
        if (submitting.current || !previewReady(preview, values)) throw new Error(t('priceReview.incomplete'));
        submitting.current = true;
        try {
          return await apply.mutateAsync(toChangeRequest(values));
        } finally {
          submitting.current = false;
        }
      }}
      draft={{ version: BULK_DRAFT_VERSION, accept: (saved) => Array.isArray((saved.values as Partial<BulkChangeValues>).propertyIds) }}
      renderDone={({ result, values }) =>
        result ? <BulkChangeDone change={result} values={values} changedDays={preview.data ? changedDaysOf(preview.data) : undefined} exitTo={exitTo} /> : <ReloadedDone exitTo={exitTo} />
      }
      {...(inPanel ? { footerStart: saveAndExit, panel: true } : { aboveFooter: saveAndExit })}
      testIds={{ root: 'bulk-wizard', next: 'bulk-wizard-next', back: 'bulk-wizard-back', finish: 'bulk-wizard-apply', finishError: 'bulk-wizard-error' }}
    />
  );
}

function ReloadedDone({ exitTo }: { exitTo: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl space-y-4 text-center" data-testid="bulk-reloaded">
      <p>{t('booking.calendar.bulk.reloaded')}</p>
      <Button type="button" onClick={() => navigate(exitTo)} data-testid="bulk-reloaded-exit">
        {t('booking.calendar.bulk.saveAndExit')}
      </Button>
    </div>
  );
}

export function CalendarBulkPage() {
  const { t } = useTranslation();
  // With the planner the change opens as a panel above it; the old address keeps working for links and bookmarks.
  if (useFeatureFlags().flags.plannerCompact) return <Navigate to={`${CALENDAR_PATH}?panel=bulk`} replace />;

  return (
    <AppShell>
      <div className="min-w-0 space-y-6" data-testid="calendar-bulk-page">
        <PageHeader title={t('booking.calendar.bulk.title')} description={t('booking.calendar.bulk.description')} crumbs="auto" />
        <div className={FOCUS_COLUMN}>
          <BulkChangeWizard />
        </div>
      </div>
    </AppShell>
  );
}
