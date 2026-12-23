import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ApiClient } from '@/api/client';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { Composer } from './composer';
import { Directory } from './directory';
import { ActivityList } from './activity-list';
import { ImportButton } from './import-button';
import { endpoint, initial, isPending, type Prospect, type Snapshot } from './model';
import { RecordPanel } from './record-panel';

const TABS = ['agencies', 'suppliers', 'history'] as const;
type Tab = (typeof TABS)[number];
type Action = 'import' | 'save' | 'send' | 'cancel';

export function StaffCrmPage() {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [params] = useSearchParams();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'agencies';
  const supplier = tab === 'suppliers';
  const query = useQuery({
    queryKey: ['admin', 'staff-crm'],
    queryFn: () => ApiClient.get<Snapshot>(endpoint),
    gcTime: 0,
    refetchInterval: (q) => (q.state.data?.history.some((h) => isPending(h.state)) ? 10_000 : false),
  });
  const [busy, setBusy] = useState(false);
  const [editing, edit] = useState<Prospect>();
  const [draft, compose] = useState<Prospect[]>();
  // A list that starts over has no row selected: the ones just written to must not be written to again by mistake.
  const [round, startOver] = useState(0);
  const snapshot = query.data;

  async function post(action: Action, body: unknown, id?: string) {
    setBusy(true);
    try {
      const result = await ApiClient.post<{ added?: number; count?: number }>([endpoint, action, id].filter(Boolean).join('/'), body);
      toast.success(t(`staffCrm.done.${action}`, { count: result?.added ?? result?.count ?? 0 }));
      edit(undefined);
      compose(undefined);
      startOver((n) => n + 1);
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('staffCrm.notConfirmed'));
    } finally {
      await query.refetch();
      setBusy(false);
    }
  }

  const importRecords = (rows: Prospect[]) => post('import', rows.map((row) => ({ ...row, supplier })));
  const actions = tab === 'history' ? undefined : (
    <div className="flex gap-2">
      <ImportButton supplier={supplier} busy={busy} onImport={importRecords} />
      <Button className="max-md:order-first max-md:flex-1" onClick={() => edit({ ...initial, supplier, id: crypto.randomUUID() })}>
        <Plus className="size-4" aria-hidden="true" />
        {t('staffCrm.new')}
      </Button>
    </div>
  );
  const list = {
    snapshot,
    isLoading: query.isLoading,
    error: query.isError ? query.error : undefined,
    onRetry: () => void query.refetch(),
    onOpen: edit,
  };
  const waiting = snapshot?.history.filter((h) => h.state === 'queued').length;

  return (
    <div className="space-y-6" data-testid="staff-crm-page">
      <PageHeader title={t('nav.staffCrm')} description={t('staffCrm.description')} action={isPhone ? undefined : actions} />
      <Tabs
        label={t('staffCrm.sections')}
        value={tab}
        items={[
          { value: 'agencies', label: t('staffCrm.agencies') },
          { value: 'suppliers', label: t('staffCrm.suppliers') },
          { value: 'history', label: t('staffCrm.history'), count: waiting, countLabel: t('staffCrm.waiting', { count: waiting ?? 0 }) },
        ]}
        panelClassName="space-y-4"
      >
        {tab === 'history' ? (
          <ActivityList key={round} {...list} busy={busy} onCancel={(batch) => post('cancel', {}, batch)} />
        ) : (
          <Directory key={`${tab}-${round}`} {...list} supplier={supplier} phoneActions={isPhone ? actions : undefined} onWrite={compose} />
        )}
      </Tabs>
      {editing ? (
        <RecordPanel
          key={editing.id}
          record={editing}
          categories={snapshot?.categories ?? []}
          invitation={snapshot?.invitations?.find((i) => i.prospect === editing.id)}
          history={snapshot?.history.filter((h) => h.prospect === editing.id) ?? []}
          busy={busy}
          onClose={() => edit(undefined)}
          onSave={(p) => void (p.revision ? post('save', p) : post('import', [p]))}
          onWrite={() => { edit(undefined); compose([editing]); }}
        />
      ) : null}
      {draft && snapshot ? (
        <Composer list={draft} config={snapshot} busy={busy} close={() => compose(undefined)} submit={(body) => void post('send', body)} />
      ) : null}
    </div>
  );
}
