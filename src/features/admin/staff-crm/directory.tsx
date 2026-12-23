import { useMemo, type ReactNode } from 'react';
import { ContactRound, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { formatStayDate } from '@/lib/stay-dates';
import { SettingsNotice } from '../components/settings-notice';
import { canOpenChat } from './chat-draft';
import { categoryText, exclusion, INVITATION_LOOK, stagesOf, type Prospect, type Snapshot } from './model';
import { InvitationPill, StagePill, VerifiedChannels } from './status';

const PAGE_SIZE = 25;

const CHANNEL_TESTS: Record<string, (p: Prospect) => boolean> = {
  email: (p) => !exclusion(p, 'email'),
  chat: canOpenChat,
  whatsapp: (p) => !exclusion(p, 'whatsapp'),
  phone: (p) => !exclusion(p, 'call'),
  blocked: (p) => p.blocked,
};

export interface CrmListProps {
  snapshot?: Snapshot;
  isLoading: boolean;
  error?: unknown;
  onRetry: () => void;
  onOpen: (record: Prospect) => void;
}

interface DirectoryProps extends CrmListProps {
  supplier: boolean;
  phoneActions?: ReactNode;
  onWrite: (records: Prospect[]) => void;
}

export function Directory({ snapshot, supplier, isLoading, error, onRetry, onOpen, onWrite, phoneActions }: DirectoryProps) {
  const { t, i18n } = useTranslation();
  const records = useMemo(() => snapshot?.prospects.filter((p) => !!p.supplier === supplier) ?? [], [snapshot, supplier]);
  const invitations = useMemo(() => new Map(snapshot?.invitations?.map((i) => [i.prospect, i])), [snapshot]);
  const statusOf = (p: Prospect) => invitations.get(p.id)?.status ?? 'none';

  const list = useMemo(() => {
    const country = (p: Prospect) => t(`staffCrm.country.${p.country}`, { defaultValue: p.country });
    const next = (p: Prospect) => (p.next ? formatStayDate(p.next, i18n.language, { dateStyle: 'medium' }) || p.next : '—');
    const stageNames = stagesOf(supplier);
    // The two lists keep their own filters in the address: a category of the suppliers is not a segment of the agencies.
    const own = (id: string) => (supplier ? `supplier-${id}` : id);
    const oneOf = (key: 'priority' | 'segment' | 'language', label: string) => ({
      id: own(key), label, type: 'select' as const, allLabel: t('listView.filters.all'),
      options: (rows: readonly Prospect[]) => [...new Map(rows.filter((p) => p[key]).map((p) => [p[key], key === 'segment' ? categoryText(p, t) : p[key]]))]
        .map(([value, name]) => ({ value, label: name })).sort((a, b) => a.label.localeCompare(b.label, i18n.language)),
      test: (p: Prospect, value: string) => p[key] === value,
    });
    const segment = t(supplier ? 'staffCrm.field.category' : 'staffCrm.field.segment');
    return defineList<Prospect>({
      key: supplier ? 'staff-crm-suppliers' : 'staff-crm-agencies',
      title: t(supplier ? 'staffCrm.suppliers' : 'staffCrm.agencies'),
      rowKey: (p) => p.id,
      rowLabel: (p) => p.name,
      singleRow: true,
      wideDefaultColumns: true,
      cardsUntil: 'lg',
      cardsSelectable: true,
      csv: false,
      search: {
        label: t('staffCrm.search'),
        placeholder: t('staffCrm.search'),
        text: (p) => [p.name, p.area, p.contact, p.role, p.email, p.id, p.phone, p.whatsapp].join(' '),
      },
      chips: [
        { id: 'all', label: t('staffCrm.all'), counted: 'always' },
        ...stageNames.map((stage) => ({ id: stage.key, label: t(`staffCrm.stages.${stage.key}`), counted: true as const, test: (p: Prospect) => p.stage === stage.value })),
      ],
      filters: [
        {
          id: 'country', label: t('staffCrm.field.country'), type: 'select',
          options: ['IT', 'CH'].map((value) => ({ value, label: t(`staffCrm.country.${value}`) })), test: (p, value) => p.country === value,
        },
        oneOf('priority', t('staffCrm.field.priority')),
        oneOf('segment', segment),
        ...(supplier ? [{
          id: 'invitation', label: t('staffCrm.invitation.label'), type: 'select' as const,
          options: Object.keys(INVITATION_LOOK).map((value) => ({ value, label: t(`staffCrm.invitation.${value}`) })),
          test: (p: Prospect, value: string) => (invitations.get(p.id)?.status ?? 'none') === value,
        }] : []),
        oneOf('language', t('staffCrm.field.language')),
        {
          id: 'channel', label: t('staffCrm.channel.label'), type: 'select',
          options: Object.keys(CHANNEL_TESTS).map((value) => ({ value, label: t(`staffCrm.channel.filter.${value}`) })),
          test: (p, value) => CHANNEL_TESTS[value]?.(p) ?? true,
        },
      ],
      columns: [
        {
          id: 'name', label: t(supplier ? 'staffCrm.field.supplier' : 'staffCrm.field.agency'), always: true, rowHeader: true, sort: (p) => p.name,
          render: (p, cell) => (
            <span className="[overflow-wrap:anywhere]">
              {cell.open(p.name)}
              {p.priority ? <span className="block text-xs font-normal text-muted-foreground">{t('staffCrm.priority', { value: p.priority })}</span> : null}
            </span>
          ),
        },
        {
          id: 'area', label: t('staffCrm.field.market'), default: true, sort: (p) => p.area,
          render: (p) => <>{p.area || '—'}<span className="block text-xs text-muted-foreground">{country(p)}</span></>,
        },
        { id: 'segment', label: segment, default: true, render: (p) => categoryText(p, t) || '—' },
        ...(supplier ? [{ id: 'invitation', label: t('staffCrm.invitation.column'), default: true, render: (p: Prospect) => <InvitationPill invitation={invitations.get(p.id)} /> }] : []),
        { id: 'stage', label: t('staffCrm.field.stage'), default: true, render: (p) => <StagePill record={p} /> },
        { id: 'next', label: t('staffCrm.field.next'), default: true, className: 'whitespace-nowrap', sort: (p) => p.next || null, render: next },
        { id: 'channels', label: t('staffCrm.channel.column'), default: true, render: (p) => <VerifiedChannels record={p} /> },
      ],
      card: (p) => ({
        title: p.name,
        sub: [p.area, p.priority, p.next ? next(p) : categoryText(p, t)].filter(Boolean).join(' · '),
        status: supplier
          ? <span className="flex flex-col items-end gap-1"><InvitationPill invitation={invitations.get(p.id)} /><StagePill record={p} /></span>
          : <StagePill record={p} />,
      }),
      onRowOpen: onOpen,
      bulk: [{ id: 'write', label: t(supplier ? 'staffCrm.inviteSelected' : 'staffCrm.writeSelected'), icon: Send, opensPanel: true, run: onWrite }],
      countLabel: (count) => t('staffCrm.count', { count }),
      empty: { icon: ContactRound, title: t('staffCrm.empty'), description: t('staffCrm.emptyHint') },
      noResults: { title: t('staffCrm.noResults') },
    });
  }, [t, i18n.language, supplier, invitations, onOpen, onWrite]);

  const count = (test: (p: Prospect) => boolean) => records.filter(test).length;
  const figures: [string, number][] = [
    [t('staffCrm.kpi.records'), records.length],
    [t('staffCrm.kpi.email'), count(CHANNEL_TESTS.email)],
    [t('staffCrm.kpi.whatsapp'), count(CHANNEL_TESTS.whatsapp)],
    supplier ? [t('staffCrm.kpi.joined'), count((p) => statusOf(p) === 'joined')] : [t('staffCrm.kpi.demo'), count((p) => p.stage === 'Demo fissata')],
  ];
  const channels = snapshot && (['invite', 'email', 'whatsapp'] as const)
    .filter((channel) => supplier || channel !== 'invite')
    .map((channel) => t(`staffCrm.channel.${channel}.${snapshot[channel] ? 'on' : 'off'}`)).join(' · ');

  return (
    <>
      {snapshot ? (
        <>
          <dl className="grid grid-cols-2 gap-3 max-md:gap-2 lg:grid-cols-4" data-testid="staff-crm-figures">
            {figures.map(([label, value]) => (
              <div key={label} className="flex min-w-0 flex-col-reverse justify-end gap-0.5 rounded-lg border bg-card px-4 py-3.5 max-md:px-3 max-md:py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-[1.375rem] font-semibold leading-tight tabular-nums max-md:text-lg">{value}</dd>
              </div>
            ))}
          </dl>
          <SettingsNotice tone="info" title={t('staffCrm.channel.title')}>{channels}. {t('staffCrm.channel.rule')}</SettingsNotice>
        </>
      ) : null}
      {phoneActions}
      <ListView
        list={list}
        rows={records}
        pageSize={PAGE_SIZE}
        isLoading={isLoading}
        isError={error !== undefined}
        error={error}
        errorTitle={t('staffCrm.loadError')}
        onRetry={onRetry}
        viewsScope={null}
        testId="staff-crm-list"
      />
    </>
  );
}
