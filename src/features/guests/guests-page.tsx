import { useContext, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Megaphone, Upload, UserPlus } from 'lucide-react';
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
import { guestsApi } from '@/api/guests.api';
import { NewGuestDialog } from './components/new-guest-dialog';
import { useGuestsList } from './guests-list';
import { GuestsSubTabs } from './guests-sub-tabs';
import { exportGuests } from './lib/export-guests';

const PAGE_SIZE = 20;
const CRM_GROUPS_PATH = '/app/short-rent/crm/segments';
const IMPORT_PATH = '/app/short-rent/crm/segments?import=1';

export function GuestsPage() {
  const { t, i18n } = useTranslation();
  const list = useGuestsList();
  const viewsScope = useListViewsScope();
  const { state } = useListState(list);
  const search = state.q.trim();
  const { flags } = useFeatureFlags();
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

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['guests', { search, page: state.page }],
    queryFn: () => guestsApi.getAll({ search: search || undefined, page: state.page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const runExport = async () => {
    setExporting(true);
    try {
      const { count, truncated } = await exportGuests(list, search, i18n.language);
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

        <ListView
          list={list}
          mode="server"
          rows={data?.items ?? []}
          totalCount={data?.totalCount}
          pageSize={PAGE_SIZE}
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
