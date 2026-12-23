import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Copy, Home, Mail, MoreHorizontal, Send, Trash2, UsersRound } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useCampaignCommand, usePreviewCount } from '@/queries/campaigns';
import type { Campaign } from '@/types/campaign.types';
import { marketingErrorText } from '../marketing-error';
import { CampaignPill } from './campaign-pill';
import { CAMPAIGN_FILTERS, campaignPath, errorKeyOf, groupByMonth, matchesFilter, mayDelete, outcomeOf, type CampaignFilter, type CampaignOutcome } from './campaign-status';
import { scopeLabel } from '../places/property-scope';

const PRIMARY_KEY: Record<CampaignOutcome, string> = {
  draft: 'marketingViewer.row.primary.draft',
  pending: 'marketingViewer.row.primary.pending',
  approved: 'marketingViewer.row.primary.approved',
  scheduled: 'marketingViewer.row.primary.scheduled',
  sending: 'marketingViewer.row.primary.sending',
  sent: 'marketingViewer.row.primary.sent',
  sentNone: 'marketingViewer.row.primary.sentNone',
  failed: 'marketingViewer.row.primary.failed',
};

function useDateText() {
  const { i18n } = useTranslation();
  return (iso: string | null | undefined) => (iso ? formatRomeDateTime(iso, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : '');
}

function NextLine({ campaign, outcome }: { campaign: Campaign; outcome: CampaignOutcome }) {
  const { t } = useTranslation();
  const date = useDateText();
  const reason = campaign.lastError ? t(`marketingViewer.errors.${errorKeyOf(campaign.lastError)}`) : '';
  return (
    <p className="text-sm text-foreground/75" data-testid="campaign-row-next">
      {t(`marketingViewer.row.next.${outcome}`, {
        scheduled: date(campaign.scheduledAt),
        sent: date(campaign.sentAt),
        created: date(campaign.createdAt),
        count: campaign.sentCount,
        reason,
      })}
    </p>
  );
}

function ReachChip({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  const counted = campaign.status === 'Draft' || campaign.status === 'PendingApproval' || campaign.status === 'Approved' || campaign.status === 'Failed';
  const reach = usePreviewCount(counted ? campaign.segmentId : '', campaign.propertyId ?? undefined);
  if (!counted || reach.data === undefined) return null;
  const zero = reach.data.count === 0;
  return (
    <span className={cn('text-xs font-medium', zero ? 'text-warning-foreground' : 'text-foreground/70')} data-testid="campaign-row-reach">
      {reach.data.matching != null && reach.data.matching > reach.data.count
        ? t('marketingHub.count.reachableOf', { count: reach.data.count, total: reach.data.matching })
        : t('marketingViewer.row.reachable', { count: reach.data.count })}
    </span>
  );
}

function campaignPriority(campaign: Campaign) {
  switch (outcomeOf(campaign)) {
    case 'sentNone':
    case 'failed': return 0;
    case 'pending': return 1;
    case 'approved': return 2;
    case 'draft': return 3;
    default: return 4;
  }
}

function RowMenu({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const command = useCampaignCommand(campaign.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const run = async (kind: 'duplicate' | 'test' | 'delete') => {
    try {
      const result = await command.mutateAsync({ kind });
      if (result.kind === 'duplicate') {
        toast.success(t('marketingViewer.toast.duplicated'));
        navigate(campaignPath(result.id));
      } else if (result.kind === 'test') {
        toast.success(t('marketingViewer.toast.testSent', { email: result.sentTo }));
      } else {
        toast.success(t('marketingViewer.toast.deleted'));
      }
    } catch (error) {
      toast.error(marketingErrorText(error, t));
    }
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={t('marketingViewer.row.more', { subject: campaign.subject })} data-testid="campaign-row-menu">
            <MoreHorizontal aria-hidden="true" className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => void run('duplicate')}>
            <Copy aria-hidden="true" className="size-4" />
            {t('marketingViewer.actions.duplicate')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run('test')}>
            <Mail aria-hidden="true" className="size-4" />
            {t('marketingViewer.actions.test')}
          </DropdownMenuItem>
          {mayDelete(campaign) ? (
            <DropdownMenuItem onSelect={() => setConfirmDelete(true)} className="text-danger-foreground">
              <Trash2 aria-hidden="true" className="size-4" />
              {t('marketingViewer.actions.delete')}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmationDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('marketingViewer.confirm.delete.title')}
        description={t('marketingViewer.confirm.delete.text')}
        confirmLabel={t('marketingViewer.actions.delete')}
        variant="destructive"
        isLoading={command.isPending}
        onConfirm={async () => {
          await run('delete');
          setConfirmDelete(false);
        }}
      />
    </>
  );
}

export function CampaignRow({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  const outcome = outcomeOf(campaign);
  const path = campaignPath(campaign.id);
  return (
    <article
      className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3 border-b py-3 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center"
      data-testid="campaign-row"
      data-status={campaign.status}
    >
      {campaign.coverUrl ? (
        <img src={campaign.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full rounded-xl object-cover" />
      ) : (
        <span aria-hidden="true" className="grid aspect-square w-full place-items-center rounded-xl bg-primary-soft text-primary-text">
          <Send className="size-6" />
        </span>
      )}
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 break-words text-base font-semibold leading-snug">
            <Link to={path} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {campaign.subject}
            </Link>
          </h3>
          <CampaignPill outcome={outcome} className="px-2.5 py-0.5 text-xs" />
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground/70">
          <span className="inline-flex items-center gap-1" data-testid="campaign-row-property">
            <Home aria-hidden="true" className="size-3.5 shrink-0" />
            {scopeLabel(campaign, t)}
          </span>
          <span className="inline-flex items-center gap-1">
            <UsersRound aria-hidden="true" className="size-3.5 shrink-0" />
            {campaign.segmentName}
          </span>
          <ReachChip campaign={campaign} />
        </p>
        <NextLine campaign={campaign} outcome={outcome} />
      </div>
      <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1">
        <Button asChild size="sm" variant={outcome === 'failed' || outcome === 'sentNone' || outcome === 'draft' ? 'default' : 'outline'}>
          <Link to={path} data-testid="campaign-row-open">
            {t(PRIMARY_KEY[outcome])}
          </Link>
        </Button>
        <RowMenu campaign={campaign} />
      </div>
    </article>
  );
}

export function CampaignList({ campaigns }: { campaigns: readonly Campaign[] }) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<CampaignFilter>('all');
  const months = useMemo(() => groupByMonth(campaigns.filter((campaign) => matchesFilter(campaign, filter))), [campaigns, filter]);
  const monthLabel = (key: string) =>
    new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}-15T12:00:00Z`));

  return (
    <div className="space-y-4" data-testid="campaign-list">
      <FilterRow
        label={t('listView.filters.title')}
        pillsLabel={t('marketingViewer.filters.label')}
        pills={CAMPAIGN_FILTERS.map((value) => (
          <FilterPill key={value} aria-pressed={filter === value} count={campaigns.filter((campaign) => matchesFilter(campaign, value)).length} onClick={() => setFilter(value)} data-testid={`campaign-filter-${value}`}>
            {t(`marketingViewer.filters.${value}`)}
          </FilterPill>
        ))}
      />
      {months.length === 0 ? (
        <p className="rounded-2xl bg-muted/50 p-4 text-sm text-foreground/75" data-testid="campaign-list-empty">
          {t('marketingViewer.filters.empty')}
        </p>
      ) : (
        months.map((month) => (
          <section key={month.key} aria-labelledby={`campaign-month-${month.key}`} className="space-y-2">
            <h3 id={`campaign-month-${month.key}`} className="text-sm font-semibold capitalize text-foreground/70">
              {monthLabel(month.key)}
            </h3>
            <div className="space-y-2">
              {[...month.items].sort((a, b) => campaignPriority(a) - campaignPriority(b)).map((campaign) => (
                <CampaignRow key={campaign.id} campaign={campaign} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
