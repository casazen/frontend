import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WorkspaceSdiApi, type ServiceIssuer } from '@/api/workspace-sdi.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { formatRomeDateTime } from '@/lib/stay-dates';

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
    <Card className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t('admin.sdiService.issuers')}</h2>
        <Input type="search" className="min-h-11 max-w-md" placeholder={t('admin.sdiService.filter')} aria-label={t('admin.sdiService.filter')}
          value={filter} onChange={event => setFilter(event.target.value)} />
      </div>
      {revoke.isError && <Alert variant="danger">{t('admin.sdiService.revokeFailed')}</Alert>}
      {revoke.isSuccess && <Alert variant="success">{t('admin.sdiService.revoked')}</Alert>}
      {query.isLoading ? <SkeletonLine lines={3} label={t('admin.sdiService.issuers')} />
        : query.isError || !issuers ? <ErrorState title={t('admin.sdiService.loadError')} onRetry={() => void query.refetch()} />
        : !issuers.length ? <p className="text-sm text-muted-foreground">{t(term ? 'workspaceView.noMatches' : 'admin.sdiService.noIssuers')}</p>
        : <ul className="divide-y border-t">
          {issuers.map(item => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-56">
                <p className="break-words font-medium">{item.orgName}</p>
                <p className="text-muted-foreground">{t('admin.sdiService.activated', {
                  suffix: item.vatSuffix || '—', date: formatRomeDateTime(item.activatedAt, i18n.language, { dateStyle: 'medium' }),
                })}</p>
              </div>
              <p>{t('admin.sdiService.sent', { used: item.used })}</p>
              <Badge variant={item.active ? 'success' : 'outline'}>{t(item.active ? 'admin.sdiService.active' : 'admin.sdiService.paused')}</Badge>
              <Button className="min-h-11" type="button" variant="outline" disabled={revoke.isPending}
                aria-label={t('admin.sdiService.revokeFor', { name: item.orgName, suffix: item.vatSuffix || '—' })}
                onClick={() => { revoke.reset(); setSelected(item); }}>{t('admin.sdiService.revoke')}</Button>
            </li>
          ))}
        </ul>}
      {target && <ConfirmationDialog open onOpenChange={open => { if (!open) setSelected(null); }} title={t('admin.sdiService.revoke')}
        description={t('admin.sdiService.revokeHint', { name: target.orgName, suffix: target.vatSuffix || '—' })}
        confirmLabel={t('admin.sdiService.revoke')} isLoading={revoke.isPending} confirmDisabled={query.isError}
        onConfirm={() => revoke.mutate(target.id)} />}
    </Card>
  );
}
