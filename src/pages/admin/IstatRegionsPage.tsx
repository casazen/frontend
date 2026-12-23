import { useState, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { Check, Clock, ExternalLink, Search, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { REGISTER_LINK, RegisterEmpty, RegisterList, RegisterListRow, RegisterPill, RegisterTable, type RegisterTone } from '@/features/admin/components/register-table';
import { RegisterSearch } from '@/features/admin/components/register-search';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { deadlineShown } from '@/features/compliance/lib/istat-coverage-model';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { isHttpsAddress } from '@/lib/onboarding-panel';
import { cn, formatDate } from '@/lib/utils';
import { useIstatRegions, useRereadIstatRegions } from '@/queries/use-istat-regions';
import { ISTAT_COVERAGES, type IstatCoverage, type IstatRegionRule } from '@/types/istat.types';
import { IstatRegionDialog } from './istat-region-dialog';
import { territoryName } from './istat-region-form';

const COVERAGE_PILL: Record<IstatCoverage, { tone: RegisterTone; icon: LucideIcon }> = {
  Covered: { tone: 'success', icon: Check },
  NotCovered: { tone: 'neutral', icon: X },
  Unknown: { tone: 'neutral', icon: Clock },
};

const coverageOf = (value: string): IstatCoverage => ISTAT_COVERAGES.find((candidate) => candidate === value) ?? 'Unknown';

const rowId = (row: Pick<IstatRegionRule, 'regionIstatCode' | 'provinceCode'>): string => (row.provinceCode ? `${row.regionIstatCode}-${row.provinceCode}` : row.regionIstatCode);

function deadlineText(row: IstatRegionRule, t: TFunction) {
  const deadline = deadlineShown(row);
  return deadline.kind === 'monthly' ? t('istatRegions.deadline.monthly', { day: deadline.day }) : t(`istatRegions.deadline.${deadline.kind}`);
}

function RegionRow({ row, onEdit, busy, reading }: { row: IstatRegionRule; onEdit: () => void; busy: boolean; reading: boolean }) {
  const { t } = useTranslation();
  const coverage = coverageOf(row.octorateCoverage);
  const { tone, icon } = COVERAGE_PILL[coverage];
  const newTab = <span className="sr-only">{t('istatRegions.newTab')}</span>;

  return (
    <tr data-testid={`istat-region-row-${rowId(row)}`} data-coverage={coverage}>
      <th scope="row" className="px-3 py-2.5 text-start font-normal">{territoryName(row)}</th>
      <td>
        <span data-testid={`istat-region-system-${rowId(row)}`}>{row.system?.trim() ? row.system : t('istatRegions.notStated')}</span>
        {isHttpsAddress(row.portalUrl) && (
          <a href={row.portalUrl} target="_blank" rel="noopener noreferrer" className={cn(REGISTER_LINK, 'ms-1.5 pointer-coarse:px-2')} data-testid={`istat-region-portal-link-${rowId(row)}`}>
            <span className="sr-only">{t('istatRegions.portal')}</span><ExternalLink aria-hidden="true" className="size-4" />{newTab}
          </a>
        )}
      </td>
      <td>{deadlineText(row, t)}</td>
      <td><RegisterPill tone={tone} icon={icon} testId={`istat-region-coverage-${rowId(row)}`}>{t(`istatRegions.coverage.${coverage}`)}</RegisterPill></td>
      <td>
        {isHttpsAddress(row.sourceUrl) && (
          <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className={REGISTER_LINK} data-testid={`istat-region-source-link-${rowId(row)}`}>{t('istatRegions.source')}{newTab}</a>
        )}
      </td>
      <td className={row.verifiedAt ? undefined : 'text-muted-foreground'} data-testid={`istat-region-verified-${rowId(row)}`}>
        {row.verifiedAt ? formatDate(row.verifiedAt) : t('istatRegions.neverVerified')}
      </td>
      <td className="text-end">
        <Button type="button" variant="ghost" size="sm" className="pointer-coarse:min-h-11" onClick={onEdit} loading={reading} disabled={busy} data-testid={`istat-region-edit-${rowId(row)}`}>
          {t('istatRegions.edit')}<span className="sr-only"> {territoryName(row)}</span>
        </Button>
      </td>
    </tr>
  );
}

/**
 * «Regioni ISTAT» (E21/F01/US02/T01, decision O6, NF-44, NF-52): the table the platform staff keeps of the ISTAT communication of each region, which the hosts read from their wizard and
 * their property page. For each region (and each of the two autonomous provinces of Trentino-Alto Adige): the system of its portal, the deadline, the statistical fields it requires,
 * whether the channel manager sends it, the source the values were read from and the day they were checked. Every row starts «da verificare» and only a save, with its source, says otherwise.
 * A page of the settings of the staff console: the platform administrator's only (the server answers 403 to anyone else). A read that failed shows the error, never the rows it held before:
 * a save replaces a whole row, so it is never made from an old read.
 */
export function IstatRegionsPage() {
  const [query, setQuery] = useState('');
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const regions = useIstatRegions();
  const reread = useRereadIstatRegions();
  const [editing, setEditing] = useState<IstatRegionRule | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const edit = async (row: IstatRegionRule) => {
    if (opening !== null) return;
    setOpening(row.id);
    try {
      const fresh = (await reread()).find((candidate) => candidate.id === row.id);
      if (fresh) setEditing(fresh);
      else toast.error(t('istatRegions.toast.rereadFailed'));
    } catch {
      toast.error(t('istatRegions.toast.rereadFailed'));
    } finally {
      setOpening(null);
    }
  };

  let body: ReactNode;
  if (regions.isError) {
    body = <ErrorState testId="istat-regions-error" title={t('istatRegions.loadError')} error={regions.error} onRetry={() => void regions.refetch()} />;
  } else if (!regions.data) {
    body = (
      <div data-testid="istat-regions-loading">
        <SkeletonLine lines={6} label={t('istatRegions.loading')} />
      </div>
    );
  } else if (regions.data.length === 0) {
    body = (
      <RegisterEmpty icon={Search} title={t('istatRegions.empty')} testId="istat-regions-empty" />
    );
  } else {
    const rows = regions.data;
    const visible = rows.filter(row => matchesSearch([territoryName(row), row.system, row.regionIstatCode, row.provinceCode].filter(Boolean).join(' '), query));
    const toVerify = rows.filter((row) => !row.verifiedAt).length;
    body = (
      <>
        <RegisterSearch value={query} onChange={setQuery} label={t('istatRegions.columns.region') + ' / ' + t('istatRegions.columns.system')} />
        <p className="text-[13px] md:rounded-lg md:bg-surface-2 md:px-3 md:py-2" data-testid="istat-regions-summary">
          {t('istatRegions.summary', { count: toVerify, total: rows.length })}
        </p>
        {visible.length === 0 ? (
          <RegisterEmpty icon={Search} title={t('listView.noResults.title')} />
        ) : isPhone ? (
          <RegisterList label={t('istatRegions.title')} testId="istat-regions-list">
            {visible.map((row) => (
              <RegisterListRow key={row.id} testId={`istat-region-row-${rowId(row)}`} name={territoryName(row)} onOpen={() => void edit(row)} disabled={opening !== null}
                facts={[row.system?.trim(), deadlineText(row, t), t(`istatRegions.coverage.${coverageOf(row.octorateCoverage)}`), row.verifiedAt ? t('istatRegions.verifiedOn', { date: formatDate(row.verifiedAt) }) : t('istatRegions.neverVerified')]}
                action={<Button type="button" variant="outline" size="sm" className="min-h-11 shrink-0" onClick={() => void edit(row)} loading={opening === row.id} disabled={opening !== null} data-testid={`istat-region-edit-${rowId(row)}`}>
                  {t('istatRegions.edit')}<span className="sr-only"> {territoryName(row)}</span>
                </Button>} />
            ))}
          </RegisterList>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-card">
            <RegisterTable testId="istat-regions-table" caption={t('istatRegions.title')} columns={[
              ...(['region', 'system', 'deadline', 'coverage', 'source', 'verified'] as const).map((key) => ({ label: t(`istatRegions.columns.${key}`) })),
              { label: t('istatRegions.columns.actions'), end: true },
            ]}>
              {visible.map((row) => (
                <RegionRow key={row.id} row={row} onEdit={() => void edit(row)} busy={opening !== null} reading={opening === row.id} />
              ))}
            </RegisterTable>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="space-y-5 max-md:space-y-3" data-testid="istat-regions-page">
      <PageHeader title={t('istatRegions.title')} description={t('istatRegions.description')} />
      {body}
      {editing ? (
        <IstatRegionDialog
          key={editing.id}
          rule={editing}
          live={regions.data?.find((row) => row.id === editing.id) ?? null}
          readFailed={regions.isError}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
