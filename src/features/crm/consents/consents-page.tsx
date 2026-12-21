import { MailCheck, MailQuestionMark, MailX, ShieldCheck, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { ListCardBody } from '@/components/shared/list-view/list-card';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { CrmAvatar } from '@/features/crm/lib/crm-avatar';
import { profileEmailState } from '@/features/crm/profiles/contact-state';
import { ContactStateBadge } from '@/features/crm/profiles/contact-state-badge';
import { GuestsSubTabs } from '@/features/guests/guests-sub-tabs';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { CRM_GUESTS_KEY, useCrmOverview, useGuestCrmProfiles, useSendContactConfirmation } from '@/queries/crm';
import type { CrmLegalBasis, CrmProfileListItem } from '@/types/crm.types';

const PAGE_SIZE = 25;
const profilePath = (id: string) => `/app/short-rent/crm/guests/${encodeURIComponent(id)}`;

type ReachFilter = 'all' | 'reachable' | 'unreachable';

const FILTERS: readonly { key: ReachFilter; icon: typeof Users; reachable: boolean | undefined }[] = [
  { key: 'all', icon: Users, reachable: undefined },
  { key: 'reachable', icon: MailCheck, reachable: true },
  { key: 'unreachable', icon: MailX, reachable: false },
];

function filterOf(params: URLSearchParams): ReachFilter {
  const value = params.get('reach');
  return value === 'reachable' || value === 'unreachable' ? value : 'all';
}

function pageOf(params: URLSearchParams): number {
  const page = Number(params.get('page'));
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

function Basis({ basis }: { basis: CrmLegalBasis }) {
  const { t } = useTranslation();
  return <span className={cn('text-sm', basis === 'None' && 'text-foreground/70')}>{t(`crm.contacts.basis.${basis}`)}</span>;
}

function AskConfirmation({ profile }: { profile: CrmProfileListItem }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const send = useSendContactConfirmation();
  if (!profile.canRequestConfirmation || !profile.bestEmailContactId) return null;
  const contactId = profile.bestEmailContactId;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11"
      disabled={send.isPending}
      data-testid={`consents-ask-${profile.id}`}
      onClick={() => send.mutate({ contactId, profileId: profile.id }, { onSettled: () => void queryClient.invalidateQueries({ queryKey: CRM_GUESTS_KEY }) })}
    >
      <MailQuestionMark aria-hidden="true" className="size-4" />
      {t('crm.consents.ask')}
    </Button>
  );
}

/**
 * «Consensi» of the tab «Ospiti» of CRM e marketing: for every guest, whether the e-mail may be used for news and offers and on which
 * basis, read from the CRM profiles (`POST api/crm/guests/search`). Only the guest gives a consent: the host can only ask to confirm an
 * address, and withdraws a consent from the privacy of the guest record.
 */
export function ConsentsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canAsk = hasPermission('short-rent', 'marketing.manage');
  const [params, setParams] = useSearchParams();
  const filter = filterOf(params);
  const page = pageOf(params);
  const reachable = FILTERS.find((item) => item.key === filter)?.reachable;
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useGuestCrmProfiles({
    ...(reachable === undefined ? {} : { reachableByEmail: reachable }),
    sort: 'name',
    page,
    pageSize: PAGE_SIZE,
  });
  const overview = useCrmOverview();
  const counts: Record<ReachFilter, number | undefined> = {
    all: overview?.guests,
    reachable: overview?.reachableByEmail,
    unreachable: overview ? overview.guests - overview.reachableByEmail : undefined,
  };

  const change = (next: { reach?: ReachFilter; page?: number }) =>
    setParams((current) => {
      const out = new URLSearchParams(current);
      const reach = next.reach ?? filter;
      if (reach === 'all') out.delete('reach');
      else out.set('reach', reach);
      const nextPage = next.reach !== undefined ? 1 : next.page ?? page;
      if (nextPage > 1) out.set('page', String(nextPage));
      else out.delete('page');
      return out;
    });

  const name = (profile: CrmProfileListItem) => profile.displayName || profile.emailMasked || t('crm.list.noName');
  const nameLink = (profile: CrmProfileListItem) => (
    <Link to={profilePath(profile.id)} className="inline-flex min-h-8 items-center break-words font-semibold underline-offset-4 hover:underline">
      {name(profile)}
    </Link>
  );

  const columns: DataColumn<CrmProfileListItem>[] = [
    {
      key: 'guest',
      header: t('crm.list.columns.guest'),
      rowHeader: true,
      cell: (profile) => (
        <div className="flex min-w-0 items-center gap-3">
          <CrmAvatar name={profile.displayName} />
          {nameLink(profile)}
        </div>
      ),
    },
    {
      key: 'email',
      header: t('crm.consents.columns.email'),
      cell: (profile) => (
        <div className="min-w-0 space-y-1">
          <ContactStateBadge state={profileEmailState(profile)} />
          {profile.emailMasked ? <p className="break-all text-xs text-foreground/70">{profile.emailMasked}</p> : null}
        </div>
      ),
    },
    { key: 'emailBasis', header: t('crm.consents.columns.emailBasis'), cell: (profile) => <Basis basis={profile.emailBasis} /> },
    { key: 'whatsappBasis', header: t('crm.consents.columns.whatsappBasis'), cell: (profile) => <Basis basis={profile.whatsappBasis} /> },
  ];

  const renderCard = (profile: CrmProfileListItem) => (
    <ListCardBody
      title={nameLink(profile)}
      content={{
        lead: <CrmAvatar name={profile.displayName} />,
        title: name(profile),
        sub: profile.emailMasked || undefined,
        status: <ContactStateBadge state={profileEmailState(profile)} />,
        meta: [
          { icon: MailCheck, label: t('crm.consents.columns.emailBasis'), text: t(`crm.contacts.basis.${profile.emailBasis}`) },
          { icon: ShieldCheck, label: t('crm.consents.columns.whatsappBasis'), text: t(`crm.contacts.basis.${profile.whatsappBasis}`) },
        ],
        foot: canAsk ? <AskConfirmation profile={profile} /> : undefined,
      }}
    />
  );

  const totalCount = data?.totalCount ?? 0;

  return (
    <div className="min-w-0 space-y-6" data-testid="crm-consents-page">
      <PageHeader icon={ShieldCheck} title={t('crm.consents.title')} description={t('crm.consents.description')} />
      <GuestsSubTabs />

      <p className="text-sm text-foreground/70">{t('crm.consents.onlyGuest')}</p>

      <div role="group" aria-label={t('crm.consents.filterLabel')} className="flex flex-wrap gap-2" data-testid="consents-filters">
        {FILTERS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background"
            data-testid={`consents-filter-${key}`}
            onClick={() => change({ reach: key })}
          >
            <Icon aria-hidden="true" className="size-4" />
            {t(`crm.consents.filters.${key}`)}
            {counts[key] !== undefined ? <strong className="tabular-nums">{counts[key]}</strong> : null}
          </button>
        ))}
      </div>

      <div aria-busy={isPlaceholderData || undefined} className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
        <DataView
          label={t('crm.consents.label')}
          rows={data?.items ?? []}
          columns={columns}
          rowKey={(profile) => profile.id}
          renderCard={renderCard}
          rowActions={canAsk ? (profile) => <AskConfirmation profile={profile} /> : undefined}
          rowTestId={(profile) => `consents-row-${profile.id}`}
          cardsUntil="lg"
          isLoading={isLoading}
          isError={isError}
          error={error}
          errorTitle={t('crm.list.loadError')}
          onRetry={() => void refetch()}
          empty={{
            icon: ShieldCheck,
            title: t(filter === 'all' ? 'crm.consents.emptyTitle' : 'crm.consents.noMatch'),
            description: t(filter === 'all' ? 'crm.consents.empty' : 'crm.list.noMatch.description'),
            ...(filter === 'all' ? {} : { action: { label: t('crm.filters.clear'), onClick: () => change({ reach: 'all' }) } }),
          }}
          testId="crm-consents"
          footer={
            data && totalCount > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
                <p role="status" className="text-sm text-foreground/70" data-testid="consents-count">{t('crm.list.count', { count: totalCount })}</p>
                <ListPagination page={page} pageSize={data.pageSize} totalCount={totalCount} onPageChange={(next) => change({ page: next })} />
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
