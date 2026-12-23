import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertCircle, AlertTriangle, Ban, Building2, CheckCircle2, Clock, Hourglass, KeyRound, Layers, Lock, RefreshCw, type LucideIcon } from 'lucide-react';
import {
  propertyActivationApi, propertyPreparationApi, type PreparationRow, type PreparationSelection, type PropertyImportSnapshot,
} from '@/api/property-activation.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { ListSearchBox } from '@/components/shared/list-view/list-search-box';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { isGuidedDemo } from '@/lib/guided-demo/session';
import type { StatusTone } from '@/lib/status-dictionary';
import { PropertyPreparationFacts } from '@/features/integrations/octorate/property-preparation-facts';
import { SectionTitle } from './components/section-title';
import { PreparationSelectionForm } from './preparation-selection';
import { StaffOctorateConsent } from './staff-octorate-consent';

type ImportRow = PreparationSelection & { snapshot: PropertyImportSnapshot };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const preparationKey = ['property-preparation'];
const candidateKey = [...preparationKey, 'candidates'];

function isImportRow(value: unknown): value is ImportRow {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Partial<ImportRow>;
  return typeof row.orgId === 'string' && uuid.test(row.orgId) && typeof row.propertyId === 'string' && uuid.test(row.propertyId)
    && typeof row.snapshot?.provider === 'string' && typeof row.snapshot.sourceId === 'string'
    && Array.isArray(row.snapshot.findings) && Array.isArray(row.snapshot.ratePlans);
}

function ImportInventory({ onSaved }: { onSaved: () => void }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [invalid, setInvalid] = useState(false);
  const [outcomes, setOutcomes] = useState<{ propertyId: string; problem: string | null }[]>([]);
  const upload = useMutation({
    mutationFn: async () => {
      setOutcomes([]);
      for (const row of rows) {
        let problem: string | null = null;
        try {
          await propertyActivationApi.record(row.orgId, row.propertyId, row.snapshot);
        } catch (error) {
          problem = getProblemMessage(error, t) ?? t('activationStaff.importFailure');
        }
        setOutcomes((previous) => [...previous, { propertyId: row.propertyId, problem }]);
      }
    },
    onSuccess: onSaved,
  });

  return (
    <details className="text-sm">
      <summary className="w-fit cursor-pointer py-1 text-[13px] font-semibold pointer-coarse:py-3">{t('activationStaff.importTitle')}</summary>
      <div className="space-y-3 py-2">
      <label className="block space-y-2">
        <span>{t('activationStaff.importFile')}</span>
        <Input type="file" accept=".json,application/json" disabled={upload.isPending} onChange={async (event) => {
          const file = event.target.files?.[0];
          setRows([]);
          setOutcomes([]);
          setInvalid(false);
          if (!file) return;
          try {
            if (file.size > 32_000_000) throw new Error();
            const parsed: unknown = JSON.parse(await file.text());
            if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 300 || !parsed.every(isImportRow)) throw new Error();
            if (new Set(parsed.map((row) => row.propertyId)).size !== parsed.length) throw new Error();
            setRows(parsed);
          } catch {
            setInvalid(true);
          }
        }} />
      </label>
      {invalid && <p role="alert">{t('activationStaff.invalidImport')}</p>}
      {rows.length > 0 && <p role="status" className="font-medium tabular-nums">{t('activationStaff.selection', { count: rows.length })}</p>}
      <Button type="button" size="sm" variant="outline" disabled={rows.length === 0 || upload.isPending} onClick={() => upload.mutate()}>
        {t(upload.isPending ? 'activationStaff.importing' : 'activationStaff.importAction')}
      </Button>
      {outcomes.length > 0 && <ul className="max-h-72 space-y-1 overflow-y-auto" aria-live="polite">
        {outcomes.map((row) => <li key={row.propertyId} className="break-words text-sm">{row.propertyId} · {row.problem ?? t('activationStaff.imported')}</li>)}
      </ul>}
      </div>
    </details>
  );
}

function needsReconciliation(row: PreparationRow) {
  return !row.accommodationId && (
    row.status === 'ReconcileCreation' ||
    (row.status === 'NeedsReview' && (row.errorCode === null || [
      'octorate_preparation_creation_uncertain', 'octorate_preparation_candidate_found',
      'octorate_preparation_create_precondition_failed', 'octorate_network_unknown',
    ].includes(row.errorCode)))
  );
}

function canResume(row: PreparationRow) {
  if (row.status === 'Ready') return false;
  if (row.accommodationId) return true;
  return row.status === 'Queued' ||
    row.errorCode === 'octorate_preparation_invalid_data' ||
    row.errorCode === 'octorate_preparation_environment_mismatch' ||
    row.errorCode === 'octorate_preparation_master_check_failed' ||
    row.errorCode === 'octorate_rate_limited' ||
    row.errorCode === 'octorate_network_unknown';
}

function rowStatus(row: PreparationRow) {
  if (row.status === 'NeedsReview' && row.errorCode === 'octorate_preparation_product_required') return 'ProductNeedsReview';
  if (row.status !== 'WaitingForLicense') return row.status;
  switch (row.errorCode) {
    case 'cm_auth_failed':
    case 'octorate_auth_failed':
      return 'AccessRefused';
    case 'octorate_preparation_network_access_disabled':
    case 'octorate_preparation_network_mismatch':
      return 'AccessUnconfirmed';
    case 'octorate_not_found':
      return row.lastFailedOperation === 'ReadAccommodation' ? 'AccessUnconfirmed' : 'VerificationUnavailable';
    case 'octorate_preparation_license_inactive':
      return 'LicenseInactive';
    case 'octorate_preparation_license_unconfirmed':
      return 'LicenseUnconfirmed';
    case 'octorate_preparation_product_pending':
      return 'WaitingForProduct';
    case 'octorate_preparation_license_pending':
      return 'WaitingForLicense';
    case null:
      return 'WaitingForVerification';
    default:
      return 'VerificationUnavailable';
  }
}

type PreparationStatus = ReturnType<typeof rowStatus>;

const STATUS_VIEW: Record<PreparationStatus, { tone: StatusTone; icon: LucideIcon }> = {
  Queued: { tone: 'neutral', icon: Clock },
  ReconcileCreation: { tone: 'warning', icon: AlertTriangle },
  WaitingForVerification: { tone: 'neutral', icon: Hourglass },
  WaitingForProduct: { tone: 'neutral', icon: Hourglass },
  ProductNeedsReview: { tone: 'warning', icon: AlertTriangle },
  WaitingForLicense: { tone: 'warning', icon: Hourglass },
  AccessRefused: { tone: 'danger', icon: Ban },
  AccessUnconfirmed: { tone: 'warning', icon: AlertCircle },
  LicenseInactive: { tone: 'warning', icon: KeyRound },
  LicenseUnconfirmed: { tone: 'warning', icon: AlertCircle },
  VerificationUnavailable: { tone: 'warning', icon: AlertCircle },
  Ready: { tone: 'success', icon: CheckCircle2 },
  NeedsReview: { tone: 'warning', icon: AlertTriangle },
};

const PHONE_WIDE = 'max-md:min-h-12 max-md:w-full';

type PreparationAction =
  | { kind: 'resume' }
  | { kind: 'reference'; reference: string };

function Batch({ rows, readOnly }: { rows: PreparationRow[]; readOnly: boolean }) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const referenceHelpId = useId();
  const batchId = rows[0].batchId;
  const savedReference = rows.find((row) => row.supplierReference)?.supplierReference ?? '';
  const [referenceDraft, setReferenceDraft] = useState<string | null>(null);
  const reference = referenceDraft ?? savedReference;
  const readyCount = rows.filter((row) => row.status === 'Ready').length;
  const allReady = readyCount === rows.length;
  const showReference = !allReady && rows.every((row) => row.accommodationId);
  const canRun = rows.some(canResume);
  const canCheckLicenses = rows.some((row) => row.status !== 'Ready' && row.accommodationId);
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' });
  const job = useMutation({
    mutationFn: async (action: PreparationAction) => {
      if (action.kind === 'reference') return propertyPreparationApi.supplierReference(batchId, action.reference);
      return propertyPreparationApi.resume(batchId);
    },
    onSuccess: async (_result, action) => {
      await cache.invalidateQueries({ queryKey: preparationKey });
      if (action.kind === 'reference') setReferenceDraft(null);
    },
  });

  return (
    <section className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <header className="space-y-1">
        <h4 className="break-words text-sm font-semibold">{t('activationStaff.batch', { id: batchId })}</h4>
        <p className="text-[13px]">{t('activationStaff.readyCount', { ready: readyCount, total: rows.length })}</p>
      </header>
      <ul className="space-y-3">
        {rows.map((row) => {
          const status = rowStatus(row);
          const nextAction = t(`activationStaff.nextAction.${status}`, { defaultValue: '' });
          const problem = row.errorCode && t(`activationStaff.reasons.${row.errorCode}`, {
            defaultValue: nextAction || t('activationStaff.unknownReason'),
          });
          const lastChangeAt = row.lastCheckedAt ?? row.updatedAt;
          const lastChange = new Date(lastChangeAt);
          return (
            <li key={row.id} className="space-y-1.5 rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <h5 className="min-w-0 break-words text-sm font-semibold">{row.propertyName || row.propertyId}</h5>
                <StatusPill tone={STATUS_VIEW[status].tone} icon={STATUS_VIEW[status].icon} data-preparation-status={status}>
                  {t(`activationStaff.status.${status}`)}
                </StatusPill>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {row.accommodationId && <span>{t('activationStaff.externalIdValue', { id: row.accommodationId })}</span>}
                {Number.isFinite(lastChange.getTime()) && (
                  <span>{t(row.lastCheckedAt ? 'activationStaff.lastChecked' : 'activationStaff.updated')} <time dateTime={lastChangeAt}>{dateFormatter.format(lastChange)}</time></span>
                )}
              </div>
              {!!(problem || nextAction) && <p className="break-words text-[13px]">{problem || nextAction}</p>}
              <PropertyPreparationFacts evidence={row} />
              {!!(row.lastFailedOperation || row.lastUpstreamStatusCode || row.errorCode) && (
                <details className="text-[13px]" open={!isPhone}>
                  <summary className="w-fit cursor-pointer py-1 font-semibold pointer-coarse:py-3">{t('activationStaff.diagnostics.title')}</summary>
                  <PanelFacts items={[
                    ...(row.lastFailedOperation ? [[t('activationStaff.diagnostics.operation'), t(`activationStaff.diagnostics.operations.${row.lastFailedOperation}`)] as const] : []),
                    ...(row.lastUpstreamStatusCode ? [[t('activationStaff.diagnostics.http'), row.lastUpstreamStatusCode] as const] : []),
                    ...(row.errorCode ? [[t('activationStaff.diagnostics.code'), <span key="code" className="font-mono text-xs">{row.errorCode}</span>] as const] : []),
                  ]} />
                </details>
              )}
              {!readOnly && (needsReconciliation(row) || (row.status === 'NeedsReview' && !!row.accommodationId && row.errorCode === 'octorate_preparation_product_required')) && (
                <PreparationSelectionForm key={row.accommodationId ?? row.id} row={row} />
              )}
            </li>
          );
        })}
      </ul>
      {!readOnly && (showReference || canRun) && (
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          if (!job.isPending && reference.trim() && reference.trim() !== savedReference) {
            job.mutate({ kind: 'reference', reference: reference.trim() });
          }
        }}>
          {showReference && <>
            <label className="block space-y-1.5 text-sm font-semibold">
              <span>{t('activationStaff.reference')}</span>
              <Input value={reference} maxLength={120} aria-describedby={referenceHelpId} disabled={job.isPending}
                className="font-normal" onChange={(event) => setReferenceDraft(event.target.value)} />
            </label>
            <p id={referenceHelpId} className="text-xs text-muted-foreground">
              {t(savedReference ? 'activationStaff.referenceSavedHelp' : 'activationStaff.referenceHelp')}
            </p>
          </>}
          <div className="flex flex-wrap gap-2">
            {showReference && <Button type="submit" variant="outline" size="sm" className={PHONE_WIDE}
              loading={job.isPending && job.variables?.kind === 'reference'}
              disabled={job.isPending || !reference.trim() || reference.trim() === savedReference}>
              {t('activationStaff.save')}
            </Button>}
            {canRun && <Button type="button" variant="ink" size="sm" className={PHONE_WIDE} disabled={job.isPending} loading={job.isPending && job.variables?.kind === 'resume'}
              onClick={() => job.mutate({ kind: 'resume' })}>
              {t(canCheckLicenses ? 'activationStaff.checkLicenses' : 'activationStaff.resume')}
            </Button>}
          </div>
          {showReference && <a className="inline-flex min-h-9 items-center text-[13px] text-primary-text underline underline-offset-4 pointer-coarse:min-h-11" href="mailto:openapi@octorate.com">
            {t('activationStaff.contactOctorate')}
          </a>}
        </form>
      )}
      {job.isError && <p role="alert" className="text-sm">{getProblemMessage(job.error, t) ?? t('activationStaff.importFailure')}</p>}
      {job.isSuccess && job.variables && (
        <p role="status" className="text-sm">{t(`activationStaff.feedback.${job.variables.kind}`)}</p>
      )}
    </section>
  );
}

function LoadingRows({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

export function AdminPropertyPreparationPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const cache = useQueryClient();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const readOnly = isGuidedDemo();
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('propertyId') ?? '');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const candidates = useQuery({ queryKey: [...candidateKey, search], queryFn: () => propertyPreparationApi.candidates(search), enabled: !readOnly });
  const available = candidates.data?.items ?? [];
  const selected = available.filter((row) => row.missingFields.length === 0 && selectedIds.includes(row.propertyId))
    .map(({ orgId, propertyId }) => ({ orgId, propertyId }));
  const recent = useQuery({ queryKey: preparationKey, queryFn: propertyPreparationApi.recent, refetchInterval: readOnly ? false : 5000 });
  const start = useMutation({
    mutationFn: () => propertyPreparationApi.start(selected),
    onSuccess: async () => {
      setSelectedIds([]);
      await cache.invalidateQueries({ queryKey: preparationKey });
    },
  });
  const batches = new Map<string, PreparationRow[]>();
  for (const row of recent.data ?? []) {
    const bucket = batches.get(row.batchId) ?? [];
    bucket.push(row);
    batches.set(row.batchId, bucket);
  }

  const refresh = () => void cache.invalidateQueries({ queryKey: preparationKey });
  const row = 'grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 px-3 md:grid-cols-[1.25rem_repeat(3,minmax(0,1fr))]';

  return (
    <AppShell>
      <div className="space-y-5 max-md:space-y-3">
        {flags.staffConsole
          ? <PageHeader
              crumbs={[]}
              title={t('admin.jobs.title')}
              description={t('admin.jobs.description')}
              action={isPhone ? undefined : <Button variant="outline" disabled={recent.isPending} onClick={refresh}><RefreshCw className="size-4" aria-hidden="true" />{t('admin.dashboard.refresh')}</Button>}
            />
          : <PageHeader title={t('activationStaff.title')} />}
        <div className={readOnly ? undefined : 'grid items-start gap-5 max-md:gap-3 xl:grid-cols-2 xl:grid-rows-[auto_1fr]'}>
        {!readOnly && <PanelSection title={<SectionTitle icon={Building2}>{t('activationStaff.candidatesTitle')}</SectionTitle>}>
          <ListSearchBox label={t('activationStaff.search')} placeholder={t('activationStaff.search')} value={search}
            onCommit={(value) => { setSearch(value.trim()); setSelectedIds([]); }} />
          {candidates.isPending && <LoadingRows label={t('activationStaff.loadingCandidates')} />}
          {candidates.isError && <ErrorState title={t('activationStaff.candidatesError')} onRetry={() => void candidates.refetch()} />}
          {candidates.isSuccess && available.length === 0 && <p className="text-sm text-muted-foreground">{t('activationStaff.emptyCandidates')}</p>}
          {available.length > 0 && <fieldset className="max-h-96 min-w-0 overflow-y-auto">
            <legend className="sr-only">{t('activationStaff.selectProperties')}</legend>
            <div aria-hidden="true" className={`${row} bg-surface-2 py-2.5 text-xs font-semibold text-muted-foreground max-md:hidden`}>
              <span />
              <span>{t('activationStaff.property')}</span>
              <span>{t('activationStaff.organization')}</span>
              <span>{t('activationStaff.toComplete')}</span>
            </div>
            {available.map((item) => (
              <label key={item.propertyId} className={`${row} min-h-11 border-b border-s-3 border-s-transparent py-2.5 text-sm has-checked:border-s-primary has-checked:bg-primary-soft`}>
                <input type="checkbox" className="mt-0.5 size-4 accent-primary" disabled={item.missingFields.length > 0 || start.isPending}
                  checked={item.missingFields.length === 0 && selectedIds.includes(item.propertyId)} onChange={(event) => {
                    const checked = event.target.checked;
                    setSelectedIds((previous) => checked ? [...previous, item.propertyId] : previous.filter((id) => id !== item.propertyId));
                  }} />
                <span className="min-w-0 break-words">{item.propertyName}</span>
                <span className="min-w-0 break-words max-md:col-start-2 max-md:text-xs max-md:text-muted-foreground">{item.organizationName}</span>
                {item.missingFields.length > 0 ? <span className="min-w-0 text-xs text-warning-foreground max-md:col-start-2">
                  {t('activationStaff.missingFields', { fields: item.missingFields.map((field) => t(`activationStaff.fields.${field}`, { defaultValue: field })).join(', ') })}
                </span> : <span aria-hidden="true" className="max-md:hidden">—</span>}
              </label>
            ))}
          </fieldset>}
          {candidates.data?.hasMore && <p className="text-xs text-muted-foreground">{t('activationStaff.moreCandidates')}</p>}
          <ImportInventory onSaved={() => { void cache.invalidateQueries({ queryKey: candidateKey }); }} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-[13px] tabular-nums">{t('activationStaff.selection', { count: selected.length })}</p>
            <Button variant="ink" className={PHONE_WIDE} disabled={!selected.length || start.isPending} loading={start.isPending} onClick={() => start.mutate()}>{t('activationStaff.start')}</Button>
          </div>
          {start.isError && <p role="alert" className="text-sm">{getProblemMessage(start.error, t) ?? t('activationStaff.importFailure')}</p>}
        </PanelSection>}
        <div className="min-w-0 xl:row-span-2">
          <PanelSection className="space-y-4" title={<SectionTitle icon={Layers}>{t('activationStaff.prepareTitle')}</SectionTitle>}>
            {recent.isPending && <LoadingRows label={t('activationStaff.loadingBatches')} />}
            {recent.isError && <ErrorState title={t('activationStaff.loadError')} error={recent.error} onRetry={() => void recent.refetch()} />}
            {recent.isSuccess && batches.size === 0 && <EmptyState icon={Layers} title={t('activationStaff.emptyBatches')} description={t('activationStaff.emptyBatchesDescription')} />}
            {[...batches].map(([id, rows]) => <Batch key={id} rows={rows} readOnly={readOnly} />)}
          </PanelSection>
        </div>
        {!readOnly && <PanelSection title={<SectionTitle icon={Lock}>{t('activationStaff.consent.title')}</SectionTitle>}>
          <StaffOctorateConsent rows={recent.data ?? []} />
        </PanelSection>}
        </div>
      </div>
    </AppShell>
  );
}
