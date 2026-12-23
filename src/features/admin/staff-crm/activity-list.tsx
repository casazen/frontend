import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { ConfirmAdminActionDialog } from '../components/confirm-admin-action-dialog';
import type { CrmListProps } from './directory';
import { ACTIVITY_LOOK, stageText, type Activity } from './model';
import { ActivityPill } from './status';

const PAGE_SIZE = 25;

interface ActivityListProps extends CrmListProps {
  busy: boolean;
  onCancel: (batch: string) => Promise<void>;
}

export function ActivityList({ snapshot, isLoading, error, onRetry, onOpen, busy, onCancel }: ActivityListProps) {
  const { t, i18n } = useTranslation();
  const [cancelling, setCancelling] = useState<string>();
  const records = useMemo(() => new Map(snapshot?.prospects.map((p) => [p.id, p])), [snapshot]);
  const waiting = snapshot?.history.filter((h) => h.batch === cancelling && h.state === 'queued').length ?? 0;

  const list = useMemo(() => {
    const name = (h: Activity) => records.get(h.prospect)?.name ?? h.prospect;
    const when = (h: Activity) => formatRomeDateTime(h.date, i18n.language, { dateStyle: 'short', timeStyle: 'short' });
    const channel = (h: Activity) => t(`staffCrm.activity.${h.channel}`, { defaultValue: h.channel });
    const subject = (h: Activity) => (h.channel === 'crm' ? stageText(h.subject, t) : h.subject);
    return defineList<Activity>({
      key: 'staff-crm-history',
      title: t('staffCrm.history'),
      rowKey: (h) => h.id,
      rowLabel: name,
      singleRow: true,
      cardsUntil: 'lg',
      csv: false,
      search: { label: t('staffCrm.searchHistory'), placeholder: t('staffCrm.searchHistory'), text: (h) => `${name(h)} ${subject(h)}` },
      filters: [
        {
          id: 'result', label: t('staffCrm.result'), type: 'select',
          options: Object.keys(ACTIVITY_LOOK).map((value) => ({ value, label: t(`staffCrm.state.${value}`) })), test: (h, value) => h.state === value,
        },
        {
          id: 'kind', label: t('staffCrm.kind'), type: 'select',
          options: [{ value: 'agencies', label: t('staffCrm.agencies') }, { value: 'suppliers', label: t('staffCrm.suppliers') }],
          test: (h, value) => (records.get(h.prospect)?.supplier === true) === (value === 'suppliers'),
        },
      ],
      columns: [
        { id: 'name', label: t('staffCrm.record'), always: true, rowHeader: true, className: '[overflow-wrap:anywhere]', render: name },
        { id: 'date', label: t('staffCrm.date'), default: true, className: 'whitespace-nowrap', render: when },
        { id: 'channel', label: t('staffCrm.channel.label'), default: true, render: channel },
        { id: 'subject', label: t('staffCrm.subject'), default: true, className: '[overflow-wrap:anywhere]', render: (h) => subject(h) || '—' },
        { id: 'state', label: t('staffCrm.result'), always: true, render: (h) => <ActivityPill state={h.state} /> },
      ],
      card: (h) => ({ title: name(h), sub: [when(h), channel(h), subject(h)].filter(Boolean).join(' · '), status: <ActivityPill state={h.state} /> }),
      primaryAction: (h) => (h.state === 'queued' ? { label: t('staffCrm.cancel.action'), variant: 'outline', onSelect: () => setCancelling(h.batch) } : null),
      onRowOpen: (h) => {
        const record = records.get(h.prospect);
        if (record) onOpen(record);
      },
      countLabel: (count) => t('staffCrm.activities', { count }),
      empty: { icon: History, title: t('staffCrm.noHistory'), description: t('staffCrm.noHistoryHint') },
      noResults: { title: t('staffCrm.noHistoryResults') },
    });
  }, [t, i18n.language, records, onOpen]);

  return (
    <>
      <ListView
        list={list}
        rows={snapshot?.history ?? []}
        pageSize={PAGE_SIZE}
        isLoading={isLoading}
        isError={error !== undefined}
        error={error}
        errorTitle={t('staffCrm.loadError')}
        onRetry={onRetry}
        viewsScope={null}
        testId="staff-crm-history"
      />
      <p className="text-xs text-muted-foreground">{t('staffCrm.historyLimit')}</p>
      {cancelling ? (
        <ConfirmAdminActionDialog
          destructive
          title={t('staffCrm.cancel.action')}
          description={t('staffCrm.cancel.text', { count: waiting })}
          confirmLabel={t('staffCrm.cancel.action')}
          isPending={busy}
          onCancel={() => setCancelling(undefined)}
          onConfirm={() => void onCancel(cancelling).then(() => setCancelling(undefined))}
        />
      ) : null}
    </>
  );
}
