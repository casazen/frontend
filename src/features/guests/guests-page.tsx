import { useContext, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, EyeOff, Megaphone, Upload, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useCanOpenEntry } from '@/hooks/use-can-open-entry';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { NewGuestDialog } from './components/new-guest-dialog';
import { useCanFilterGuestGroups, useGuestsList } from './guests-list';
import { GuestsSubTabs } from './guests-sub-tabs';
import { exportGuests } from './lib/export-guests';
import { GUESTS_PAGE_SIZE, guestsPageQuery } from './lib/guest-panel';
import { GUEST_GROUP_FILTER, guestListChipCounts, guestListFilters } from './lib/guest-list-insights';
import { getProblemCode } from '@/lib/api-errors';
import { refreshSegmentList } from '@/queries/campaigns';

const CRM_GROUPS_PATH = '/app/short-rent/crm/segments';
const IMPORT_PATH = '/app/short-rent/crm/segments?import=1';

export function GuestsPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const insights = flags.guestListInsights === true;
  const panel = flags.unifiedNavigation === true;
  const query = useGuestsList({ panel });
  const viewsScope = useListViewsScope();
  const { state, setFilters } = useListState(query);
  const search = state.q.trim();
  const canFilterGroups = useCanFilterGuestGroups();
  const filters = insights ? guestListFilters(state, { groups: canFilterGroups }) : undefined;
  const queryClient = useQueryClient();
  const workspace = useContext(WorkspaceContext);
  const can = (permission: string) => workspace?.hasPermission('short-rent', permission) === true;
  const canOpenGroups = useCanOpenEntry(CRM_GROUPS_PATH);
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState(false);
  // The head of the mockup (Nuovo ospite, Esporta, Importa ospiti) comes with the unified menu, where the guests are a tab of CRM e marketing.
  const unified = flags.unifiedNavigation === true;
  const inCrm = unified && flags.crmMarketing === true;
  const canCreate = unified && can('guest.write');
  const canExport = unified && can('guest.read');
  const canImport = inCrm && can('marketing.manage');
  const [params, setParams] = useSearchParams();

  // «Nuovo ospite» of CRM e marketing › Contatti opens this list with `?new=1`.
  const askedNew = canCreate && params.has('new');
  const changeCreating = (open: boolean) => {
    setCreating(open);
    if (!open && params.has('new')) {
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  };

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery(guestsPageQuery(search, state.page, filters));
  // The columns follow what the server says the person may read: the state of the list (search, pills, filters) does not depend on them.
  const personalDataHidden = insights && data?.personalDataHidden === true;
  const groupGone = Boolean(filters?.segmentId) && isAxiosError(error) && getProblemCode(error.response?.data) === 'segment_not_found';

  // A group deleted elsewhere, or out of reach now: the list goes back to every guest and the groups are read again.
  const goneGroup = groupGone ? filters?.segmentId : undefined;
  const handledGroup = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!goneGroup || handledGroup.current === goneGroup) return;
    handledGroup.current = goneGroup;
    const rest = Object.fromEntries(Object.entries(state.filters).filter(([id]) => id !== GUEST_GROUP_FILTER));
    setFilters(rest);
    void refreshSegmentList(queryClient);
    toast.warning(t('guests.insights.groupNotFound'));
  }, [goneGroup, state.filters, setFilters, queryClient, t]);
  const list = useGuestsList({ panel, personalDataHidden });

  const runExport = async () => {
    setExporting(true);
    try {
      const { count, truncated } = await exportGuests(list, search, i18n.language, filters);
      if (truncated) toast.info(t('guests.exportTruncated', { count }));
    } catch {
      toast.error(t('guests.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const menu: PageHeaderMenuItem[] = [
    ...(canExport ? [{ label: t('guests.exportList'), icon: Download, onClick: () => void runExport(), disabled: exporting, testId: 'guests-export' }] : []),
    ...(canImport ? [{ label: t('guests.importGuests'), icon: Upload, to: IMPORT_PATH, testId: 'guests-import' }] : []),
  ];

  return (
    <AppShell>
      <div className="space-y-3">
        <PageHeader
          title={t(inCrm ? 'nav.crmMarketing' : 'guests.title')}
          description={inCrm ? t('guests.crmDescription') : undefined}
          primary={canCreate ? { label: t('guests.newGuest.action'), icon: UserPlus, onClick: () => setCreating(true), testId: 'guests-new' } : undefined}
          secondary={menu.length > 0 ? menu : undefined}
          action={unified && canOpenGroups ? (
            <Link to={CRM_GROUPS_PATH} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-text hover:underline" data-testid="guests-crm-link">
              <Megaphone aria-hidden="true" className="size-4" />{t('guests.crmLink')}
            </Link>
          ) : undefined}
        />
        <GuestsSubTabs />

        {personalDataHidden ? (
          <p className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground" role="note" data-testid="guests-personal-data-hidden">
            <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span><span className="font-semibold text-foreground">{t('guests.insights.personalDataHidden.title')}</span> {t('guests.insights.personalDataHidden.description')}</span>
          </p>
        ) : null}

        <ListView
          list={list}
          mode="server"
          rows={data?.items ?? []}
          totalCount={data?.totalCount}
          pageSize={GUESTS_PAGE_SIZE}
          chipCounts={insights && !isPlaceholderData ? guestListChipCounts(data?.counts) : undefined}
          isLoading={isLoading}
          isRefreshing={isPlaceholderData}
          isError={isError && !isLoading}
          error={error}
          errorTitle={t('guests.loadError')}
          onRetry={() => void refetch()}
          viewsScope={viewsScope}
          testId="guest-list"
        />
      </div>
      {canCreate ? <NewGuestDialog open={creating || askedNew} onOpenChange={changeCreating} /> : null}
    </AppShell>
  );
}
