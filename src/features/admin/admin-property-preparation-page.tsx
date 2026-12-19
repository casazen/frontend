import { useDeferredValue, useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertCircle, AlertTriangle, Ban, CheckCircle2, Clock, Hourglass, KeyRound, type LucideIcon } from 'lucide-react';
import {
  propertyActivationApi, propertyPreparationApi, type PreparationRow, type PreparationSelection, type PropertyImportSnapshot,
} from '@/api/property-activation.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { isGuidedDemo } from '@/lib/guided-demo/session';
import type { StatusTone } from '@/lib/status-dictionary';
import { PropertyPreparationFacts } from '@/features/integrations/octorate/property-preparation-facts';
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
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-semibold">{t('activationStaff.importTitle')}</h2>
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
      <Button type="button" disabled={rows.length === 0 || upload.isPending} onClick={() => upload.mutate()}>
        {t(upload.isPending ? 'activationStaff.importing' : 'activationStaff.importAction')}
      </Button>
      {outcomes.length > 0 && <ul className="max-h-72 space-y-1 overflow-y-auto" aria-live="polite">
        {outcomes.map((row) => <li key={row.propertyId} className="break-words text-sm">{row.propertyId} · {row.problem ?? t('activationStaff.imported')}</li>)}
      </ul>}
    </section>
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

type PreparationAction =
  | { kind: 'resume' }
  | { kind: 'reference'; reference: string };

function Batch({ rows, readOnly }: { rows: PreparationRow[]; readOnly: boolean }) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const referenceHelpId = useId();
  const batchId = rows[0].batchId;
  const savedReference = rows.find((row) => row.supplierReference)?.supplierReference ?? '';
  const [referenceDraft, setReferenceDraft] = useState<string | null>(null);
  const reference = referenceDraft ?? savedReference;
  const readyCount = rows.filter((row) => row.status === 'Ready').length;
  const allReady = readyCount === rows.length;
  const showReference = !allReady && rows.every((row) => row.accommodationId);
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
    <section className="space-y-4 rounded-lg border p-4">
      <header className="space-y-1">
        <h3 className="break-words font-semibold">{t('activationStaff.batch', { id: batchId })}</h3>
        <p className="text-sm text-muted-foreground">{t('activationStaff.readyCount', { ready: readyCount, total: rows.length })}</p>
      </header>
      <ul className="divide-y">
        {rows.map((row) => {
          const status = rowStatus(row);
          const nextAction = t(`activationStaff.nextAction.${status}`, { defaultValue: '' });
          const problem = row.errorCode && t(`activationStaff.reasons.${row.errorCode}`, {
            defaultValue: nextAction || t('activationStaff.unknownReason'),
          });
          const lastChangeAt = row.lastCheckedAt ?? row.updatedAt;
          const lastChange = new Date(lastChangeAt);
          return (
            <li key={row.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h4 className="min-w-0 break-words font-medium">{row.propertyName || row.propertyId}</h4>
                <StatusPill tone={STATUS_VIEW[status].tone} icon={STATUS_VIEW[status].icon} data-preparation-status={status}>
                  {t(`activationStaff.status.${status}`)}
                </StatusPill>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {row.accommodationId && <span>{t('activationStaff.externalIdValue', { id: row.accommodationId })}</span>}
                {Number.isFinite(lastChange.getTime()) && (
                  <span>{t(row.lastCheckedAt ? 'activationStaff.lastChecked' : 'activationStaff.updated')} <time dateTime={lastChangeAt}>{dateFormatter.format(lastChange)}</time></span>
                )}
              </div>
              {!!(problem || nextAction) && <p className="break-words text-sm">{problem || nextAction}</p>}
              <PropertyPreparationFacts evidence={row} />
              {!!(row.lastFailedOperation || row.lastUpstreamStatusCode || row.errorCode) && (
                <details className="text-sm">
                  <summary className="w-fit cursor-pointer font-medium">{t('activationStaff.diagnostics.title')}</summary>
                  <dl className="grid gap-2 py-2 sm:grid-cols-3">
                    {row.lastFailedOperation && <div>
                      <dt className="text-muted-foreground">{t('activationStaff.diagnostics.operation')}</dt>
                      <dd>{t(`activationStaff.diagnostics.operations.${row.lastFailedOperation}`)}</dd>
                    </div>}
                    {row.lastUpstreamStatusCode && <div>
                      <dt className="text-muted-foreground">{t('activationStaff.diagnostics.http')}</dt>
                      <dd>{row.lastUpstreamStatusCode}</dd>
                    </div>}
                    {row.errorCode && <div className="min-w-0">
                      <dt className="text-muted-foreground">{t('activationStaff.diagnostics.code')}</dt>
                      <dd className="break-all">{row.errorCode}</dd>
                    </div>}
                  </dl>
                </details>
              )}
              {!readOnly && (needsReconciliation(row) || (row.status === 'NeedsReview' && !!row.accommodationId && row.errorCode === 'octorate_preparation_product_required')) && (
                <PreparationSelectionForm key={row.accommodationId ?? row.id} row={row} />
              )}
            </li>
          );
        })}
      </ul>
      {!readOnly && showReference && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
          <p id={referenceHelpId} className="text-sm">
            {t(savedReference ? 'activationStaff.referenceSavedHelp' : 'activationStaff.referenceHelp')}
          </p>
          {!savedReference && <a className="inline-block text-sm font-medium underline underline-offset-4" href="mailto:openapi@octorate.com">
            {t('activationStaff.contactOctorate')}
          </a>}
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            if (!job.isPending && reference.trim() && reference.trim() !== savedReference) {
              job.mutate({ kind: 'reference', reference: reference.trim() });
            }
          }}>
            <label className="w-full space-y-1 text-sm font-medium sm:w-auto">
              <span>{t('activationStaff.reference')}</span>
              <Input value={reference} maxLength={120} aria-describedby={referenceHelpId} disabled={job.isPending}
                onChange={(event) => setReferenceDraft(event.target.value)} />
            </label>
            <Button type="submit" variant="outline"
              loading={job.isPending && job.variables?.kind === 'reference'}
              disabled={job.isPending || !reference.trim() || reference.trim() === savedReference}>
              {t('activationStaff.save')}
            </Button>
          </form>
        </div>
      )}
      {!readOnly && rows.some(canResume) && (
        <Button type="button" disabled={job.isPending} loading={job.isPending && job.variables?.kind === 'resume'}
          onClick={() => job.mutate({ kind: 'resume' })}>
          {t(canCheckLicenses ? 'activationStaff.checkLicenses' : 'activationStaff.resume')}
        </Button>
      )}
      {job.isError && <p role="alert" className="text-sm">{getProblemMessage(job.error, t) ?? t('activationStaff.importFailure')}</p>}
      {job.isSuccess && job.variables && (
        <p role="status" className="text-sm">{t(`activationStaff.feedback.${job.variables.kind}`)}</p>
      )}
    </section>
  );
}

export function AdminPropertyPreparationPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const cache = useQueryClient();
  const readOnly = isGuidedDemo();
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('propertyId') ?? '');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const deferredSearch = useDeferredValue(search.trim());
  const candidates = useQuery({ queryKey: [...candidateKey, deferredSearch], queryFn: () => propertyPreparationApi.candidates(deferredSearch), enabled: !readOnly });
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

  return (
    <AppShell>
      <div className="space-y-5">
        {flags.staffConsole
          ? <PageHeader title={t('admin.jobs.title')} description={t('admin.jobs.description')} />
          : <PageHeader title={t('activationStaff.title')} />}
        {!readOnly && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="text-lg font-semibold">{t('activationStaff.candidatesTitle')}</h2>
          <label className="block space-y-1">
            <span>{t('activationStaff.search')}</span>
            <Input type="search" value={search} maxLength={120} onChange={(event) => { setSearch(event.target.value); setSelectedIds([]); }} />
          </label>
          {candidates.isPending && <p role="status">{t('activationStaff.loadingCandidates')}</p>}
          {candidates.isError && <ErrorState title={t('activationStaff.candidatesError')} onRetry={() => void candidates.refetch()} />}
          {candidates.isSuccess && available.length === 0 && <p>{t('activationStaff.emptyCandidates')}</p>}
          {candidates.data?.hasMore && <p>{t('activationStaff.moreCandidates')}</p>}
          {available.length > 0 && <fieldset className="max-h-96 divide-y overflow-y-auto rounded-lg border px-3">
            <legend className="px-1">{t('activationStaff.selectProperties')}</legend>
            {available.map((row) => (
              <label key={row.propertyId} className="flex items-start gap-3 rounded-lg p-3 has-checked:bg-muted">
                <input type="checkbox" className="mt-1" disabled={row.missingFields.length > 0 || start.isPending}
                  checked={row.missingFields.length === 0 && selectedIds.includes(row.propertyId)} onChange={(event) => {
                    const checked = event.target.checked;
                    setSelectedIds((previous) => checked ? [...previous, row.propertyId] : previous.filter((id) => id !== row.propertyId));
                  }} />
                <Monogram name={row.organizationName} className="size-8 rounded-lg text-xs" />
                <span className="min-w-0">
                  <span className="block break-words font-medium">{row.propertyName}</span>
                  <span className="block break-words text-sm text-muted-foreground">{row.organizationName}</span>
                  {row.missingFields.length > 0 && <span className="block text-sm text-muted-foreground">
                    {t('activationStaff.missingFields', { fields: row.missingFields.map((field) => t(`activationStaff.fields.${field}`, { defaultValue: field })).join(', ') })}
                  </span>}
                </span>
              </label>
            ))}
          </fieldset>}
          <p role="status" className="font-medium tabular-nums">{t('activationStaff.selection', { count: selected.length })}</p>
          <Button disabled={!selected.length || search.trim() !== deferredSearch || start.isPending} onClick={() => start.mutate()}>{t('activationStaff.start')}</Button>
          {start.isError && <p role="alert">{getProblemMessage(start.error, t) ?? t('activationStaff.importFailure')}</p>}
        </section>
        <ImportInventory onSaved={() => { void cache.invalidateQueries({ queryKey: candidateKey }); }} />
        </div>}
        <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="text-lg font-semibold">{t('activationStaff.prepareTitle')}</h2>
          {!readOnly && <StaffOctorateConsent rows={recent.data ?? []} />}
          {recent.isPending && <p role="status">{t('activationStaff.loadingBatches')}</p>}
          {recent.isError && <ErrorState title={t('activationStaff.loadError')} error={recent.error} onRetry={() => void recent.refetch()} />}
          {recent.isSuccess && batches.size === 0 && <p>{t('activationStaff.emptyBatches')}</p>}
          {[...batches].map(([id, rows]) => <Batch key={id} rows={rows} readOnly={readOnly} />)}
        </section>
      </div>
    </AppShell>
  );
}
