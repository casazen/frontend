import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ExternalLink, Info, Loader2, ShieldAlert, TriangleAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { BookingSiteNav } from '../components/booking-site-nav';
import { RadioOption, SettingsCard } from '../components/settings-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatLegalDate } from '@/features/legal/legal-paths';
import { useWorkspace } from '@/hooks/use-workspace';
import { needsOrgSetup } from '@/lib/onboarding';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { orgDocumentPath } from '@/lib/org-document-paths';
import { cn } from '@/lib/utils';
import { useCurrentUser } from '@/queries/use-users';
import type { OrgSiteDocumentKind, OrgSiteDocumentSource, OrgSiteDocumentState, OrgSiteDocumentVersion } from '@/types';
import {
  DOCUMENT_CONTENT_MAX_LENGTH,
  DOCUMENT_URL_MAX_LENGTH,
  checkSiteDocumentForm,
  normalizeDocumentText,
} from './site-documents-rules';
import {
  useLoadSiteDocumentVersion,
  usePublishSiteDocument,
  useSiteDocuments,
  useWithdrawSiteDocument,
} from './use-site-documents';

export function SiteDocumentsPage() {
  return (
    <AppShell>
      <SiteDocumentsContent />
    </AppShell>
  );
}

export function SiteDocumentsContent() {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const isAdmin = isOrgBillingAdmin(contexts);
  const { user, org } = useCurrentUser();
  const documentsQuery = useSiteDocuments(isAdmin);
  const [base, setBase] = useState<DocumentBase | null>(null);

  if (user && needsOrgSetup(user)) {
    return <Navigate to="/onboarding" replace />;
  }

  const renderContent = () => {
    if (!isAdmin) {
      return (
        <div
          role="alert"
          data-testid="site-documents-admin-required"
          className="flex items-start gap-3 rounded-lg border bg-muted/40 p-6 text-sm"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium">{t('orgSettings.adminRequired.title')}</p>
            <p className="text-muted-foreground">{t('siteDocuments.adminRequired')}</p>
          </div>
        </div>
      );
    }

    if (documentsQuery.isPending) {
      return (
        <div className="space-y-6" data-testid="site-documents-loading">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      );
    }

    if (documentsQuery.isError) {
      return (
        <div
          role="alert"
          data-testid="site-documents-error"
          className="space-y-3 rounded-md border border-destructive/40 p-4 text-sm"
        >
          <p className="text-destructive">{t('siteDocuments.loadError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void documentsQuery.refetch()}>
            {t('shared.errorFallback.tryAgain')}
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          {documentsQuery.data.map((state) => (
            <SiteDocumentCard
              key={state.kind}
              state={state}
              orgSlug={org?.slug ?? null}
              base={base?.kind === state.kind ? base : null}
            />
          ))}
        </div>
        {documentsQuery.data.some((state) => state.history.length > 0) && (
          <SiteDocumentVersions states={documentsQuery.data} onUseAsBase={setBase} />
        )}
        <div
          className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4 text-sm"
          data-testid="site-documents-responsibility"
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium">{t('siteDocuments.responsibility.title')}</p>
            <p className="text-muted-foreground">{t('siteDocuments.responsibility.body')}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[60rem] space-y-5" data-testid="site-documents-page">
      <div>
        <PageHeader
          title={t('siteDocuments.title')}
          description={t('siteDocuments.description')}
        />
        <BookingSiteNav />
      </div>
      {renderContent()}
    </div>
  );
}

const SOURCES: readonly OrgSiteDocumentSource[] = ['Text', 'ExternalUrl'];

interface DocumentBase {
  kind: OrgSiteDocumentKind;
  version: OrgSiteDocumentVersion;
}

interface DocumentForm {
  source: OrgSiteDocumentSource;
  content: string;
  externalUrl: string;
}

function toForm(state: OrgSiteDocumentState): DocumentForm {
  const current = state.current;
  return {
    source: current?.source ?? 'Text',
    content: current?.content ?? '',
    externalUrl: current?.externalUrl ?? '',
  };
}

function isUnchanged(state: OrgSiteDocumentState, form: DocumentForm): boolean {
  const current = state.current;
  if (!state.published || !current) return false;
  if (form.source !== current.source) return false;
  return form.source === 'Text'
    ? normalizeDocumentText(form.content) === normalizeDocumentText(current.content ?? '')
    : form.externalUrl.trim() === (current.externalUrl ?? '');
}

function SiteDocumentCard({
  state,
  orgSlug,
  base,
}: {
  state: OrgSiteDocumentState;
  orgSlug: string | null;
  base: DocumentBase | null;
}) {
  const { t, i18n } = useTranslation();
  const { kind } = state;
  const publish = usePublishSiteDocument(kind);
  const withdraw = useWithdrawSiteDocument(kind);
  const editorRef = useRef<HTMLFieldSetElement>(null);

  const [form, setForm] = useState<DocumentForm>(() => toForm(state));
  const [submitted, setSubmitted] = useState(false);
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const [synced, setSynced] = useState(state);
  if (state !== synced) {
    setSynced(state);
    setForm(toForm(state));
    setSubmitted(false);
    setConfirmingWithdraw(false);
  }

  const [syncedBase, setSyncedBase] = useState(base);
  if (base !== syncedBase) {
    setSyncedBase(base);
    if (base) {
      const { source, content, externalUrl } = base.version;
      setForm({ source, content: content ?? '', externalUrl: externalUrl ?? '' });
      setSubmitted(false);
    }
  }
  useEffect(() => {
    if (base) editorRef.current?.querySelector<HTMLElement>('textarea, input[type="url"]')?.focus();
  }, [base]);

  const errorKey = submitted ? checkSiteDocumentForm(form.source, form.content, form.externalUrl) : null;
  const unchanged = isUnchanged(state, form);
  const contentLength = normalizeDocumentText(form.content).length;
  const busy = publish.isPending || withdraw.isPending;
  const idPrefix = `site-document-${kind}`;

  const handlePublish = () => {
    setSubmitted(true);
    if (checkSiteDocumentForm(form.source, form.content, form.externalUrl)) return;
    publish.mutate(
      form.source === 'Text'
        ? { source: 'Text', content: form.content }
        : { source: 'ExternalUrl', externalUrl: form.externalUrl.trim() },
    );
  };

  const statusText = state.published
    ? t('siteDocuments.status.published', {
        version: state.current?.version,
        date: state.current ? formatLegalDate(state.current.publishedAt, i18n.language) : '',
      })
    : state.current?.withdrawnAt
      ? t('siteDocuments.status.withdrawn', { date: formatLegalDate(state.current.withdrawnAt, i18n.language) })
      : t('siteDocuments.status.never');

  const title = t(`siteDocuments.kinds.${kind}.title`);
  const changed =
    form.source !== toForm(state).source ||
    form.content !== toForm(state).content ||
    form.externalUrl !== toForm(state).externalUrl;
  return (
    <SettingsCard
      title={title}
      testId={idPrefix}
      action={
        orgSlug && state.published ? (
          <a
            href={orgDocumentPath(orgSlug, kind)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-text hover:underline pointer-coarse:min-h-11"
            data-testid={`${idPrefix}-open-public`}
          >
            {t('siteDocuments.openLink')}
            <span className="sr-only"> {title}</span>
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        ) : undefined
      }
    >
      <div>
        <p className="flex items-start gap-2 text-sm" data-testid={`${idPrefix}-status`}>
          {state.published ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-foreground" aria-hidden />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden />
          )}
          {statusText}
        </p>
        {changed && <p className="mt-1 text-xs font-medium text-warning-foreground">{t('siteDocuments.draft')}</p>}
      </div>
      <fieldset ref={editorRef} disabled={busy} id={`${idPrefix}-form`} className="min-w-0 space-y-4">
        <legend className="sr-only">{title}</legend>
        <p className="text-sm text-muted-foreground">{t(`siteDocuments.kinds.${kind}.description`)}</p>
        <fieldset className="min-w-0 space-y-2.5">
          <legend className="sr-only">{t('siteDocuments.source.label')}</legend>
          {SOURCES.map((source) => (
            <RadioOption
              key={source}
              name={`${idPrefix}-source`}
              value={source}
              checked={form.source === source}
              onChange={() => setForm((f) => ({ ...f, source }))}
              data-testid={`${idPrefix}-source-${source}`}
              title={t(`siteDocuments.source.options.${source}`)}
            />
          ))}
        </fieldset>

        {form.source === 'Text' ? (
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-content`}>{t('siteDocuments.content.label')}</Label>
            <Textarea
              id={`${idPrefix}-content`}
              rows={8}
              value={form.content}
              placeholder={t('siteDocuments.content.placeholder')}
              aria-invalid={errorKey ? true : undefined}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              data-testid={`${idPrefix}-content`}
            />
            <p
              className={cn(
                'text-sm',
                contentLength > DOCUMENT_CONTENT_MAX_LENGTH ? 'text-destructive' : 'text-muted-foreground',
              )}
              data-testid={`${idPrefix}-counter`}
            >
              {t('siteDocuments.content.counter', {
                length: contentLength.toLocaleString(i18n.language),
                max: DOCUMENT_CONTENT_MAX_LENGTH.toLocaleString(i18n.language),
              })}
            </p>
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer">{t('siteDocuments.format.summary')}</summary>
              <p className="mt-2">{t('siteDocuments.format.body')}</p>
            </details>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-url`}>{t('siteDocuments.url.label')}</Label>
            <Input
              id={`${idPrefix}-url`}
              type="url"
              inputMode="url"
              maxLength={DOCUMENT_URL_MAX_LENGTH}
              value={form.externalUrl}
              placeholder={t('siteDocuments.url.placeholder')}
              aria-invalid={errorKey ? true : undefined}
              onChange={(e) => setForm((f) => ({ ...f, externalUrl: e.target.value }))}
              data-testid={`${idPrefix}-url`}
            />
            <p className="text-sm text-muted-foreground">{t('siteDocuments.url.hint')}</p>
          </div>
        )}

        {errorKey ? (
          <p className="text-sm text-destructive" role="alert" data-testid={`${idPrefix}-error`}>
            {t(errorKey, { max: DOCUMENT_CONTENT_MAX_LENGTH.toLocaleString(i18n.language) })}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={handlePublish} disabled={busy || unchanged} data-testid={`${idPrefix}-publish`}>
            {publish.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {state.current ? t('siteDocuments.actions.publishNew') : t('siteDocuments.actions.publishFirst')}
          </Button>

          {state.published && !confirmingWithdraw ? (
            <Button
              type="button"
              variant="outline"
              className="border-destructive/50 text-destructive hover:bg-destructive/5 hover:text-destructive"
              disabled={busy}
              onClick={() => setConfirmingWithdraw(true)}
              data-testid={`${idPrefix}-withdraw`}
            >
              {t('siteDocuments.actions.withdraw')}
            </Button>
          ) : null}
        </div>

        {confirmingWithdraw ? (
          <div
            role="alert"
            className="space-y-3 rounded-md border border-amber-500/50 bg-amber-50 p-4 text-sm text-amber-950"
            data-testid={`${idPrefix}-withdraw-confirm`}
          >
            <p>{t('siteDocuments.actions.withdrawConfirm')}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={withdraw.isPending}
                onClick={() => withdraw.mutate()}
                data-testid={`${idPrefix}-withdraw-yes`}
              >
                {withdraw.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {t('siteDocuments.actions.withdrawYes')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmingWithdraw(false)}>
                {t('siteDocuments.actions.withdrawCancel')}
              </Button>
            </div>
          </div>
        ) : null}
      </fieldset>
    </SettingsCard>
  );
}

function SiteDocumentVersions({
  states,
  onUseAsBase,
}: {
  states: OrgSiteDocumentState[];
  onUseAsBase: (base: DocumentBase) => void;
}) {
  const { t } = useTranslation();
  const heading = 'px-4 py-2.5 text-start text-xs font-semibold text-muted-foreground sm:px-5';
  return (
    <SettingsCard title={t('siteDocuments.history.title')} bodyClassName="p-0 sm:p-0" testId="site-documents-versions">
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={t('siteDocuments.history.title')}>
        <table className="w-full text-sm max-sm:block">
          <thead className="border-b bg-muted/50 max-sm:sr-only">
            <tr>
              <th scope="col" className={heading}>{t('siteDocuments.history.document')}</th>
              <th scope="col" className={heading}>{t('siteDocuments.history.version')}</th>
              <th scope="col" className={heading}>{t('siteDocuments.history.publishedAt')}</th>
              <th scope="col" className={heading}>{t('siteDocuments.history.state')}</th>
              <th scope="col" className={heading}><span className="sr-only">{t('siteDocuments.history.useAsBase')}</span></th>
            </tr>
          </thead>
          {states.map((state) =>
            state.history.length > 0 ? (
              <tbody key={state.kind} className="divide-y divide-border/60 max-sm:block not-first-of-type:border-t" data-testid={`site-document-${state.kind}-history`}>
                {state.history.map((version) => (
                  <SiteDocumentVersionRow key={version.version} state={state} version={version} onUseAsBase={onUseAsBase} />
                ))}
              </tbody>
            ) : null,
          )}
        </table>
      </div>
    </SettingsCard>
  );
}

function SiteDocumentVersionRow({
  state,
  version,
  onUseAsBase,
}: {
  state: OrgSiteDocumentState;
  version: OrgSiteDocumentVersion;
  onUseAsBase: (base: DocumentBase) => void;
}) {
  const { t, i18n } = useTranslation();
  const { kind } = state;
  const loadVersion = useLoadSiteDocumentVersion(kind);
  const isCurrent = version.version === state.current?.version;
  const status = !isCurrent ? 'replaced' : version.withdrawnAt ? 'withdrawn' : 'inUse';
  const document = t(`siteDocuments.kinds.${kind}.title`);
  const cell = 'sm:px-5 sm:py-2.5';
  return (
    <tr className="max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1 max-sm:px-4 max-sm:py-3">
      <td className={cn(cell, 'max-sm:w-full')}>
        {document}
        <span className="block text-xs text-muted-foreground">{t(`siteDocuments.history.source.${version.source}`)}</span>
      </td>
      <td className={cell}>
        <span className="text-muted-foreground sm:hidden">{t('siteDocuments.history.version')} </span>
        {version.version}
      </td>
      <td className={cn(cell, 'whitespace-nowrap')}>{formatLegalDate(version.publishedAt, i18n.language)}</td>
      <td className={cell}>
        <Badge variant={status === 'inUse' ? 'success' : status === 'withdrawn' ? 'warning' : 'secondary'} className="rounded-full">
          {t(`siteDocuments.history.${status}`)}
        </Badge>
      </td>
      <td className={cn(cell, 'text-end max-sm:ms-auto')}>
        {isCurrent ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="whitespace-nowrap"
            disabled={loadVersion.isPending}
            aria-label={t('siteDocuments.history.useVersionAsBase', { document, version: version.version })}
            onClick={() => loadVersion.mutate(version.version, { onSuccess: (loaded) => onUseAsBase({ kind, version: loaded }) })}
            data-testid={`site-document-${kind}-use-version-${version.version}`}
          >
            {t('siteDocuments.history.useAsBase')}
          </Button>
        )}
      </td>
    </tr>
  );
}
