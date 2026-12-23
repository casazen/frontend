import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorkspaceSdiApi, type ServiceIssuer } from '@/api/workspace-sdi.api';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { SettingsActionCard } from './settings-action-card';
import { SettingsNotice } from './settings-notice';

const rowGrid = 'grid items-center gap-x-3 gap-y-1 px-3 grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_7rem_6.5rem_11.5rem]';

const issuersKey = ['admin', 'workspace-sdi', 'issuers'] as const;

export function ServiceIssuers({ onChange }: { onChange: () => void }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<ServiceIssuer | null>(null);
  const query = useQuery({ queryKey: issuersKey, queryFn: WorkspaceSdiApi.issuers, gcTime: 0 });
  const revoke = useMutation({
    mutationFn: WorkspaceSdiApi.revokeService,
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: issuersKey });
      void client.invalidateQueries({ queryKey: ['workspace-sdi'] });
      onChange();
    },
  });
  const term = filter.trim().toLocaleLowerCase();
  const issuers = query.data?.filter(item => item.orgName.toLocaleLowerCase().includes(term) || item.vatSuffix.includes(term));
  const target = selected && query.data?.find(item => item.id === selected.id && item.activatedAt === selected.activatedAt);

  return (
    <PanelSection level={2} title={t('admin.sdiService.issuers')}>
      <label className="relative block md:max-w-75">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input type="search" className="min-h-11 ps-9" placeholder={t('admin.sdiService.filter')} aria-label={t('admin.sdiService.filter')}
          value={filter} onChange={event => setFilter(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
      </label>
      {revoke.isError && <SettingsNotice tone="danger">{t('admin.sdiService.revokeFailed')}</SettingsNotice>}
      {revoke.isSuccess && <SettingsNotice tone="success">{t('admin.sdiService.revoked')}</SettingsNotice>}
      {query.isLoading ? <SkeletonLine lines={3} label={t('admin.sdiService.issuers')} />
        : query.isError || !issuers ? <ErrorState title={t('admin.sdiService.loadError')} onRetry={() => void query.refetch()} />
        : !issuers.length ? <p className="text-sm text-muted-foreground">{t(term ? 'workspaceView.noMatches' : 'admin.sdiService.noIssuers')}</p>
        : <div role="table" aria-label={t('admin.sdiService.issuers')} className="text-sm max-md:divide-y max-md:rounded-lg max-md:border">
          <div role="row" className={`${rowGrid} bg-surface-2 py-2.5 text-xs font-semibold text-muted-foreground max-md:hidden`}>
            <span role="columnheader">{t('admin.sdiService.issuer')}</span>
            <span role="columnheader">{t('admin.sdiService.used')}</span>
            <span role="columnheader">{t('admin.sdiService.status')}</span>
            <span role="columnheader"><span className="sr-only">{t('admin.sdiService.revoke')}</span></span>
          </div>
          {issuers.map(item => (
            <div role="row" key={item.id} className={`${rowGrid} py-2.5 md:border-b`}>
              <div role="cell" className="min-w-0">
                <p className="break-words font-semibold">{item.orgName}</p>
                <p className="text-xs text-muted-foreground">{t('admin.sdiService.activated', {
                  suffix: item.vatSuffix || '—', date: formatRomeDateTime(item.activatedAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' }),
                })}<span className="md:hidden"> · {t('admin.sdiService.sentShort', { count: item.used })}</span></p>
              </div>
              <span role="cell" className="tabular-nums max-md:hidden">{item.used}</span>
              <span role="cell" className="max-md:col-start-1"><Badge variant={item.active ? 'success' : 'outline'} className="rounded-full">{t(item.active ? 'admin.sdiService.active' : 'admin.sdiService.paused')}</Badge></span>
              <span role="cell" className="text-end max-md:col-start-2 max-md:row-span-2 max-md:row-start-1 max-md:self-center">
                <Button size="sm" className="pointer-coarse:min-h-11" type="button" variant="danger-outline" disabled={revoke.isPending} aria-haspopup="dialog"
                  aria-label={t('admin.sdiService.revokeFor', { name: item.orgName, suffix: item.vatSuffix || '—' })}
                  onClick={() => { revoke.reset(); setSelected(item); }}><span className="max-md:hidden">{t('admin.sdiService.revoke')}</span><span className="md:hidden">{t('admin.sdiService.revokeShort')}</span></Button>
              </span>
            </div>
          ))}
        </div>}
      {target && (
        <SettingsActionCard key={target.id} title={t('admin.sdiService.revoke')} busy={revoke.isPending} onClose={() => setSelected(null)}
          description={t('admin.sdiService.revokeHint', { name: target.orgName, suffix: target.vatSuffix || '—' })}
          footer={<>
            <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" disabled={revoke.isPending} onClick={() => setSelected(null)}>{t('shared.cancel')}</Button>
            <Button type="button" size="sm" variant="danger-outline" className="pointer-coarse:min-h-11" disabled={query.isError} loading={revoke.isPending}
              onClick={() => { revoke.mutate(target.id); setSelected(null); }}>{t('admin.sdiService.revoke')}</Button>
          </>} />
      )}
    </PanelSection>
  );
}
