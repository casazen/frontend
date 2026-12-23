import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { FocusBlock, PlainSection, StatStrip, StatTile } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { Monogram } from '@/components/shared/monogram';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import {
  useCloseReadiness,
  useDownloadPublishedFile,
  useOwnerNames,
  useOwnerPayout,
  useOwnerPayouts,
  useOwnerVersions,
  useVersionDetail,
} from '@/queries/use-owner-accounting';
import { useProperties } from '@/queries/use-properties';
import type { OwnerLedgerEntry, OwnerPayout, OwnerPortalTouristTax, OwnerStatementVersion } from '@/types';
import { CorrectionDialog } from './components/correction-dialog';
import { Disclosure } from './components/disclosure';
import { ExternalInvoicesPanel } from './components/external-invoices-panel';
import { LedgerLineDrawer } from './components/ledger-line-drawer';
import { OwnerActionDialogs } from './components/owner-action-dialogs';
import { FinanceAdminRequired, OwnerAccountingError } from './components/owner-accounting-error';
import { OwnerInvoicePanel } from './components/owner-invoice-panel';
import { PayoutReconciliationPanel } from './components/payout-reconciliation-panel';
import { StatementGroups } from './components/statement-groups';
import { TaxEvidenceView } from './components/tax-evidence';
import {
  LEDGER_IMMUTABLE_CODE,
  OWNER_CLOSE_PATH,
  actionsOf,
  camelCode,
  changesSince,
  closePath,
  isKnownIssue,
  isInformational,
  isPeriodOver,
  isSettled,
  issuesOfVersion,
  messageOf,
  otherActionsOf,
  ownerFinancialPath,
  previewReconciliation,
  primaryActionOf,
  problemFacts,
  shortId,
  shownAmount,
  sortedEntries,
  statementPath,
  toCents,
  type ActionContext,
  type ActionKey,
  type RowActions,
} from './owner-accounting-model';
import { useOwnerActions } from './use-owner-actions';
import { useOwnerFormat } from './use-owner-format';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

/**
 * The statement of an owner for a month, one version of it (E06/F05/US02/T04, NF-110): where the version stands and the next step, the figures and the
 * formula that links them, every line with its explanation and the way to its source, what changed since the previous version, the payouts with the
 * withholding evidence and the reconciliation, and the invoices linked from the agency's external fiscal system. The statement is not a fiscal document
 * and the page says so; it offers no way to issue an invoice. A published version has no edit: a change is a new version, which supersedes it.
 */
export function StatementDetailPage() {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const { versionId } = useParams();

  if (!isOrgBillingAdmin(contexts)) {
    return (
      <div className="space-y-6" data-testid="statement-detail-page">
        <PageHeader title={t('ownerAccounting.statement.titleGeneric')} crumbs="auto" />
        <FinanceAdminRequired />
      </div>
    );
  }
  return <StatementLoader versionId={versionId ?? ''} />;
}

function StatementLoader({ versionId }: { versionId: string }) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const detail = useVersionDetail(versionId);

  if (detail.isPending) {
    return (
      <div className="space-y-6" data-testid="statement-detail-page">
        <PageHeader title={t('ownerAccounting.statement.titleGeneric')} crumbs="auto" />
        <SkeletonCard lines={5} label={t('ownerAccounting.statement.loading')} />
      </div>
    );
  }
  if (detail.isError || !detail.data) {
    const notFound = getHttpStatus(detail.error) === 404;
    // The refusal of a version whose lines no longer give the totals it stores (409 `owner_ledger_immutable`): the server shows neither the figures nor the files rather than a wrong net, and
    // it is not a failure of the connection, so it has its own words and no retry. Whatever an earlier read left in the cache: a failed read keeps the old data.
    const immutable = getHttpStatus(detail.error) === 409 && problemFacts(detail.error).code === LEDGER_IMMUTABLE_CODE;
    return (
      <div className="space-y-6" data-testid="statement-detail-page">
        <PageHeader title={t('ownerAccounting.statement.titleGeneric')} crumbs="auto" />
        {immutable ? (
          <Alert
            variant="warning"
            role="alert"
            title={t('ownerAccounting.statement.immutableTitle')}
            action={
              <Button asChild size="sm" variant="outline">
                <Link to={pathOf(OWNER_CLOSE_PATH)}>{t('ownerAccounting.statement.backToClose')}</Link>
              </Button>
            }
            data-testid="statement-immutable"
          >
            {t('ownerAccounting.statement.immutableBody')}
          </Alert>
        ) : notFound ? (
          <Alert
            variant="warning"
            title={t('ownerAccounting.statement.notFound')}
            action={
              <Button asChild size="sm" variant="outline">
                <Link to={pathOf(OWNER_CLOSE_PATH)}>{t('ownerAccounting.statement.backToClose')}</Link>
              </Button>
            }
            data-testid="statement-not-found"
          >
            {t('ownerAccounting.statement.notFoundBody')}
          </Alert>
        ) : (
          <OwnerAccountingError error={detail.error} title={t('ownerAccounting.statement.loadError')} onRetry={() => void detail.refetch()} />
        )}
      </div>
    );
  }
  return <StatementContent version={detail.data.version} entries={detail.data.entries} touristTax={detail.data.touristTax} />;
}

const NO_ACTIONS: RowActions = { prepare: false, regenerate: false, approve: false, publish: false, payout: false, close: false, closeWaitsForTheEnd: false, stale: false, settled: false };
const VISIBLE_LINES = 25;

function StatementContent({ version, entries, touristTax }: { version: OwnerStatementVersion; entries: OwnerLedgerEntry[]; touristTax?: OwnerPortalTouristTax[] }) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { money, dateTime, month } = useOwnerFormat();
  const { flags } = useFeatureFlags();
  // With the invoice of the property manager on, CasaZen issues it (panel «Fattura del PM»): nobody issues outside it, so the links to invoices issued elsewhere are not offered.
  const invoicing = isFeatureEnabled(flags, 'ownerInvoicing');
  const period = useMemo(() => ({ year: version.year, month: version.month }), [version.year, version.month]);
  const owners = useOwnerNames();
  const versions = useOwnerVersions(period.year, period.month, version.ownerId);
  const readiness = useCloseReadiness(period.year, period.month);
  const payouts = useOwnerPayouts(version.ownerId);
  const properties = useProperties();
  const download = useDownloadPublishedFile();
  const [explained, setExplained] = useState<OwnerLedgerEntry | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [source, setSource] = useState('');
  const [correcting, setCorrecting] = useState(false);

  const owner = owners.data?.find((candidate) => candidate.id === version.ownerId);
  const ownerName = owner ? `${owner.firstName} ${owner.lastName}`.trim() : t('ownerAccounting.owner.unnamed', { id: shortId(version.ownerId) });
  const periodName = month(period.year, period.month);
  const title = t('ownerAccounting.statement.title', { owner: ownerName, period: periodName });

  const allVersions = versions.data ?? [];
  const latest = allVersions.find((candidate) => candidate.status !== 'Superseded') ?? null;
  const isCurrent = latest?.id === version.id;
  const ownerReadiness = readiness.data?.owners.find((candidate) => candidate.ownerId === version.ownerId);
  const monthOver = isPeriodOver(period, todayInRome());
  const ctx: ActionContext = { period, ownerId: version.ownerId, ownerName, version: latest, versionIds: allVersions.map((candidate) => candidate.id) };
  const controller = useOwnerActions(ctx);
  const payoutsOfMonth = (payouts.data ?? []).filter((payout) => ctx.versionIds.includes(payout.statementVersionId));
  const known = versions.isSuccess && readiness.isSuccess;
  const settled = payouts.isSuccess && latest !== null && isSettled(latest, payoutsOfMonth, ctx.versionIds);
  const actions = known && isCurrent
    ? actionsOf({ status: ownerReadiness?.status ?? 'Open', version: latest, isDirty: ownerReadiness?.isDirty ?? false, issues: ownerReadiness?.issues ?? [], monthOver, settled })
    : NO_ACTIONS;
  const closed = ownerReadiness?.status === 'Closed';
  const primary = primaryActionOf(actions);

  const propertyNames = useMemo(() => new Map((Array.isArray(properties.data) ? properties.data : []).map((property) => [property.id, property.name] as const)), [properties.data]);
  const previous = version.supersedesVersionId ? allVersions.find((candidate) => candidate.id === version.supersedesVersionId) : undefined;
  const changes = previous ? changesSince(version, previous, entries) : null;
  const sorted = useMemo(() => sortedEntries(entries), [entries]);
  const sources = [...new Set(entries.map(entry => entry.source))];
  const matching = source ? sorted.filter(entry => entry.source === source) : sorted;
  const shown = showAll ? matching : matching.slice(0, VISIBLE_LINES);
  const flagged = issuesOfVersion(version);
  const published = version.status === 'Published' || (version.status === 'Superseded' && version.publishedAt !== null);

  const payoutsOfVersion = (payouts.data ?? []).filter((payout) => payout.statementVersionId === version.id);
  const preview = previewReconciliation(version, payoutsOfMonth, ctx.versionIds);

  const saveFile = () =>
    download.mutate(
      { versionId: version.id, fileName: `rendiconto-${period.year}-${String(period.month).padStart(2, '0')}-v${version.version}.json` },
      { onError: (error) => toast.error(messageOf(error, t)) },
    );

  const menu: PageHeaderMenuItem[] = [
    ...otherActionsOf(actions).map((action: ActionKey) => ({ label: t(`ownerAccounting.actions.${action}.label`), onClick: () => controller.ask(action), testId: `statement-menu-${action}` })),
    ...(published ? [{ label: t('ownerAccounting.statement.downloadPublished'), onClick: saveFile, testId: 'statement-menu-download' }] : []),
    ...(closed ? [] : [{ label: t('ownerAccounting.correction.open'), onClick: () => setCorrecting(true), testId: 'statement-menu-correction' }]),
    { label: t('ownerAccounting.statement.ownerProfile'), to: pathOf(ownerFinancialPath(version.ownerId, period)), testId: 'statement-menu-profile' },
  ];

  // A version a newer one replaced: the block says so (warning) and leads to the newer one; with no newer one named it leads back to the close like any other.
  const superseded = version.status === 'Superseded';
  const tone = version.status === 'Flagged' || superseded ? 'warning' : version.status === 'Published' || closed ? 'success' : 'neutral';
  const focusPrimary = primary
    ? { label: t(`ownerAccounting.actions.${primary}.label`), onClick: () => controller.ask(primary), loading: controller.generating, testId: 'statement-primary' }
    : superseded && version.supersededByVersionId
      ? { label: t('ownerAccounting.statement.openLatest'), href: pathOf(statementPath(version.supersededByVersionId)), testId: 'statement-open-latest' }
      : published && version.status === 'Published'
        ? { label: t('ownerAccounting.statement.downloadPublished'), onClick: saveFile, loading: download.isPending, testId: 'statement-download' }
        : { label: t('ownerAccounting.statement.backToClose'), href: pathOf(closePath(period.year, period.month)), testId: 'statement-back' };

  const charges = version.charges;
  const withheld = entries.filter((entry) => entry.type === 'Withholding').reduce((sum, entry) => sum + entry.amount, 0);

  return (
    <div className="space-y-4" data-testid="statement-detail-page" data-status={version.status}>
      <PageHeader
        title={title}
        media={<Monogram name={ownerName} className="size-10 rounded-xl" />}
        crumbs={[{ label: t('ownerAccounting.title'), to: pathOf(closePath(period.year, period.month)) }, { label: title }]}
        secondary={menu}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <FocusBlock
          tone={tone}
          title={t('ownerAccounting.statement.focusTitle', { version: version.version, status: t(`ownerAccounting.version.status.${version.status}`) })}
          body={superseded ? t('ownerAccounting.statement.superseded') : t('ownerAccounting.statement.focusBody', { balance: money(version.closingBalance, version.currency), cutoff: dateTime(version.cutoffAt) })}
          who={closed ? t('ownerAccounting.statement.closed') : undefined}
          then={actions.stale ? t('ownerAccounting.actions.stale') : undefined}
          primary={focusPrimary}
          className="rounded-none border-x-0 bg-transparent px-0 py-3 xl:col-start-1 xl:row-start-1"
          data-testid="statement-focus"
          data-guide="owner-statement"
        />

        <Alert className="xl:col-start-2 xl:row-start-1" variant="info" data-testid="statement-non-fiscal">
          {invoicing ? t('ownerAccounting.statement.nonFiscalInvoicing') : t('ownerAccounting.statement.nonFiscal')}
        </Alert>
      </div>

      {flagged.length > 0 && version.status === 'Flagged' ? (
        <Alert variant="warning" title={t('ownerAccounting.statement.flaggedTitle')} data-testid="statement-flagged">
          <ul role="list" className="list-disc space-y-1 pl-5">
            {flagged.map((issue, index) => (
              <li key={`${issue.code}-${index}`}>{isKnownIssue(issue.code) ? t(`ownerAccounting.issue.${camelCode(issue.code)}.title`) : t('ownerAccounting.issue.unknown.title', { code: issue.code })}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <StatStrip className="rounded-none border-x-0 bg-transparent px-0" pairsOnPhone label={t('ownerAccounting.statement.figures')} data-testid="statement-figures">
        <StatTile label={t('ownerAccounting.statement.revenue')} value={money(version.revenue, version.currency)} />
        <StatTile label={t('ownerAccounting.statement.costs')} value={money(version.channelFees + version.commission + charges, version.currency)} />
        <StatTile label={t('ownerAccounting.statement.paidAndWithheld')} value={money(version.payments + withheld, version.currency)} />
        <StatTile label={t('ownerAccounting.statement.closing')} value={money(version.closingBalance, version.currency)} delta={t('ownerAccounting.statement.opening', { amount: money(version.openingBalance, version.currency) })} />
      </StatStrip>

      {entries.length > 0 ? (
        <a href="#statement-movements" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{t('financeFlow.inspectLines', { count: entries.length })}</a>
      ) : null}
      <StatementGroups version={version} entries={entries} touristTax={touristTax} />

      <div id="statement-movements" tabIndex={-1} className="scroll-mt-24">
        <PlainSection title={t('ownerAccounting.lines.title')} count={matching.length} data-testid="statement-lines">
          {sources.length > 1 ? (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              {t('ownerAccounting.line.facts.source')}
              <Select className="w-full sm:w-auto" value={source} data-testid="statement-source-filter" onChange={event => { setSource(event.target.value); setShowAll(false); }}>
                <option value="">{t('financeFlow.allSources')}</option>
                {sources.map(value => <option key={value} value={value}>{t(`ownerAccounting.line.source.${value}`)}</option>)}
              </Select>
            </label>
          ) : null}
          {entries.length === 0 ? (
            <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.lines.empty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card p-2 focus-visible:outline-primary" tabIndex={0} role="region" aria-label={t('ownerAccounting.lines.caption')}>
              <table className="w-full text-sm">
                <caption className="sr-only">{t('ownerAccounting.lines.caption')}</caption>
                <thead className="max-sm:sr-only">
                  <tr className="border-b border-border bg-muted/50 text-left text-muted-foreground">
                    <th scope="col" className="py-2 pr-3 font-medium">{t('ownerAccounting.lines.date')}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{t('ownerAccounting.lines.item')}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">{t('ownerAccounting.lines.share')}</th>
                    <th scope="col" className="py-2 text-right font-medium">{t('ownerAccounting.lines.amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((entry) => {
                    const informational = isInformational(entry);
                    return (
                      <tr key={entry.id} className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline border-b border-border even:bg-muted/30 sm:table-row focus-within:bg-primary/5 last:border-0" data-testid="statement-line" data-type={entry.type} data-informational={informational ? 'true' : undefined}>
                        <td className="whitespace-nowrap py-2 pr-3 align-top">{shortDate(entry.recognitionDate)}</td>
                        <td className="col-span-full row-start-2 pb-2 pr-3 align-top sm:py-2">
                          <Button type="button" variant="link" className="h-auto min-h-11 whitespace-normal p-0 text-left" onClick={() => setExplained(entry)} data-testid="statement-line-explain">
                            {t(`ownerAccounting.line.type.${entry.type}`)}
                          </Button>
                          {entry.reversesEntryId ? <Badge variant="outline" className="ml-2">{t('ownerAccounting.line.reversal')}</Badge> : null}
                          {informational ? <Badge variant="outline" className="ml-2">{t('ownerAccounting.line.informational')}</Badge> : null}
                          <p className="break-words font-medium">
                            {[t(`ownerAccounting.line.source.${entry.source}`), entry.propertyId && propertyNames.get(entry.propertyId)].filter(Boolean).join(' · ')}
                          </p>
                          <p className="break-words text-foreground/70">{lineSummary(entry, t, money)}</p>
                        </td>
                        <td className="py-2 pr-3 text-right align-top tabular-nums" data-testid="statement-line-share">
                          <span className="mr-1 text-xs text-muted-foreground sm:hidden" aria-hidden="true">{t('ownerAccounting.lines.share')}</span>
                          {entry.sharePercent}%
                        </td>
                        <td className={cn('py-2 text-right align-top tabular-nums [overflow-wrap:anywhere] sm:whitespace-nowrap', informational && 'text-foreground/70')} data-testid="statement-line-amount">
                          {money(shownAmount(entry, entry.amount), entry.statementCurrency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {matching.length > VISIBLE_LINES ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll((current) => !current)}>
              {showAll ? t('ownerAccounting.lines.showLess') : t('ownerAccounting.lines.showAll', { count: matching.length })}
            </Button>
          ) : null}
        </PlainSection>
      </div>

      <Disclosure title={t('ownerAccounting.changes.title')} data-testid="statement-changes">
        {changes ? (
          changes.moved.length === 0 && changes.added.length === 0 ? (
            <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.changes.none', { version: previous?.version ?? 0 })}</p>
          ) : (
            <div className="space-y-3">
              <p className="break-words text-sm">{t('ownerAccounting.changes.intro', { version: previous?.version ?? 0, cutoff: dateTime(previous?.cutoffAt) })}</p>
              <ul role="list" className="space-y-1 text-sm">
                {changes.moved.map((figure) => (
                  <li key={figure.key} className="flex flex-wrap justify-between gap-2" data-testid="statement-change-figure">
                    <span>{t(`ownerAccounting.changes.figure.${figure.key}`)}</span>
                    <span className="tabular-nums">{t('ownerAccounting.changes.from', { before: money(figure.before, version.currency), after: money(figure.after, version.currency) })}</span>
                  </li>
                ))}
              </ul>
              {changes.added.length > 0 ? (
                <div>
                  <p className="text-sm font-medium">{t('ownerAccounting.changes.added', { count: changes.added.length })}</p>
                  <ul role="list" className="mt-1 space-y-1 text-sm">
                    {changes.added.map((entry) => (
                      <li key={entry.id}>
                        <Button type="button" variant="link" className="h-auto min-h-11 whitespace-normal p-0 text-left" onClick={() => setExplained(entry)}>
                          {t('ownerAccounting.changes.addedLine', { type: t(`ownerAccounting.line.type.${entry.type}`), amount: money(shownAmount(entry, entry.amount), entry.statementCurrency) })}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )
        ) : (
          <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.changes.first')}</p>
        )}
        {allVersions.length > 1 ? (
          <div className="pt-2">
            <h3 className="text-sm font-semibold">{t('ownerAccounting.changes.history')}</h3>
            <ul role="list" className="mt-1 space-y-1 text-sm" data-testid="statement-history">
              {allVersions.map((candidate) => (
                <li key={candidate.id} className="flex flex-wrap items-center gap-2">
                  {candidate.id === version.id ? (
                    <span className="font-medium">{t('ownerAccounting.changes.versionLine', { version: candidate.version, status: t(`ownerAccounting.version.status.${candidate.status}`), cutoff: dateTime(candidate.cutoffAt) })}</span>
                  ) : (
                    <Link to={pathOf(statementPath(candidate.id))} className="underline underline-offset-4">
                      {t('ownerAccounting.changes.versionLine', { version: candidate.version, status: t(`ownerAccounting.version.status.${candidate.status}`), cutoff: dateTime(candidate.cutoffAt) })}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Disclosure>

      <Disclosure title={t('ownerAccounting.payments.title')} defaultOpen={primary === 'payout' || primary === 'close'} data-testid="statement-payments">
        {payouts.isPending ? (
          <p role="status" className="text-sm text-foreground/70">
            {t('ownerAccounting.reconciliation.loading')}
          </p>
        ) : payouts.isError ? (
          <Alert variant="danger">{messageOf(payouts.error, t)}</Alert>
        ) : (
          <div className="space-y-4">
            <PayoutReconciliationPanel currency={version.currency} preview={preview} payouts={payoutsOfMonth} />
            {payoutsOfVersion.map((payout) => (
              <PayoutEvidence key={payout.id} payout={payout} propertyNames={propertyNames} />
            ))}
            {toCents(withheld) !== 0 && payoutsOfVersion.length === 0 ? <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.payments.withholdingOfAnotherVersion')}</p> : null}
          </div>
        )}
        {actions.payout || actions.close ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {actions.payout ? (
              <Button type="button" variant="outline" size="sm" onClick={() => controller.ask('payout')} data-testid="statement-payout">
                {t('ownerAccounting.actions.payout.label')}
              </Button>
            ) : null}
            {actions.close ? (
              <Button type="button" size="sm" onClick={() => controller.ask('close')} data-testid="statement-close">
                {t('ownerAccounting.actions.close.label')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {actions.closeWaitsForTheEnd ? <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.actions.closeWaits')}</p> : null}
      </Disclosure>

      <OwnerInvoicePanel version={version} />

      {invoicing ? null : (
        <Disclosure title={t('ownerAccounting.external.title')} data-testid="statement-external">
          <ExternalInvoicesPanel version={version} />
        </Disclosure>
      )}

      {published ? (
        <Disclosure title={t('ownerAccounting.statement.fileTitle')} data-testid="statement-file">
          <p className="break-words text-sm text-foreground/70">
            {t('ownerAccounting.statement.fileBody', { date: dateTime(version.publishedAt), hash: (version.publishedSha256 ?? '').slice(0, 12) })}
          </p>
          <Button type="button" variant="outline" size="sm" loading={download.isPending} onClick={saveFile} data-testid="statement-file-download">
            {t('ownerAccounting.statement.downloadPublished')}
          </Button>
        </Disclosure>
      ) : null}

      <LedgerLineDrawer entry={explained} onClose={() => setExplained(null)} propertyName={explained?.propertyId ? propertyNames.get(explained.propertyId) : undefined} />
      <OwnerActionDialogs ctx={ctx} asked={controller.asked} onDismiss={controller.dismiss} generate={controller.generate} generating={controller.generating} />
      {correcting ? <CorrectionDialog open onOpenChange={(open) => !open && setCorrecting(false)} ownerId={version.ownerId} ownerName={ownerName} currency={version.currency} /> : null}
    </div>
  );
}

function shortDate(day: string): string {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

function lineSummary(entry: OwnerLedgerEntry, t: ReturnType<typeof useTranslation>['t'], money: (amount: number, currency: string) => string): string {
  if (entry.type === 'OwnerPayment' || entry.type === 'AgencyPayment' || entry.type === 'Correction' || entry.type === 'Withholding') {
    return entry.description ?? t(`ownerAccounting.line.source.${entry.source}`);
  }
  return [t('ownerAccounting.line.steps.source'), money(shownAmount(entry, entry.sourceAmount), entry.originalCurrency)].join(' · ');
}

function PayoutEvidence({ payout, propertyNames }: { payout: OwnerPayout; propertyNames: ReadonlyMap<string, string> }) {
  const { t } = useTranslation();
  const { money, date } = useOwnerFormat();
  const detail = useOwnerPayout(payout.id);

  return (
    <div className="space-y-2 rounded-md border border-border p-3" data-testid="payout-evidence">
      <p className="break-words text-sm font-medium">
        {t('ownerAccounting.payments.payout', { date: date(payout.paidOn), amount: money(payout.grossAmount, payout.currency) })}
        {payout.reference ? ` · ${payout.reference}` : ''}
      </p>
      {detail.isPending ? (
        <p role="status" className="text-sm text-foreground/70">
          {t('ownerAccounting.payments.evidenceLoading')}
        </p>
      ) : detail.isError ? (
        <Alert variant="danger">{messageOf(detail.error, t)}</Alert>
      ) : detail.data.evidence.length === 0 ? (
        <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.payments.noEvidence')}</p>
      ) : (
        detail.data.evidence.map((evidence) => <TaxEvidenceView key={evidence.id} evidence={evidence} payoutCurrency={payout.currency} propertyNames={propertyNames} />)
      )}
    </div>
  );
}
