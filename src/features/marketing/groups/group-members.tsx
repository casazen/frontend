import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MailCheck } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { CrmAvatar } from '@/features/crm/lib/crm-avatar';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { GROUP_MEMBERS_PAGE_SIZE, useGroupMembers, useRequestMemberConfirmation } from '@/queries/marketing-groups';
import type { AudienceReason } from '@/types/campaign.types';
import type { CrmProfileListItem } from '@/types/crm.types';
import { AUDIENCE_REASONS, BAR_COLOR, isAudienceReason } from './audience-reasons';

interface GroupMembersProps {
  segmentId: string;
  reason: AudienceReason | null;
  page: number;
  presentReasons: readonly AudienceReason[];
  onReasonChange: (reason: AudienceReason | null) => void;
  onPageChange: (page: number) => void;
}

export function GroupMembers({ segmentId, reason, page, presentReasons, onReasonChange, onPageChange }: GroupMembersProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'guest.read');
  const members = useGroupMembers({ segmentId, audienceReason: reason ?? undefined, page }, canRead);
  const options = AUDIENCE_REASONS.filter((item) => presentReasons.includes(item) || item === reason);

  return (
    <section aria-labelledby="group-members-title" className="space-y-4" data-testid="group-members">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="group-members-title" className="text-lg font-semibold">
          {t('marketingGroups.members.title')}
        </h2>
        {canRead ? (
          <div className="flex items-center gap-2">
            <Label htmlFor="group-members-reason" className="text-sm">
              {t('marketingGroups.members.filter')}
            </Label>
            <select
              id="group-members-reason"
              className="h-9 rounded-lg border bg-card px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={reason ?? ''}
              onChange={(event) => onReasonChange(isAudienceReason(event.target.value) ? event.target.value : null)}
              data-testid="group-members-reason"
            >
              <option value="">{t('marketingGroups.members.all')}</option>
              {options.map((item) => (
                <option key={item} value={item}>
                  {t(`marketingGroups.reasons.${item}.label`)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {!canRead ? (
        <p className="text-sm text-foreground/75" data-testid="group-members-counts-only">
          {t('marketingGroups.members.countsOnly')}
        </p>
      ) : members.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : members.isError ? (
        <ErrorState title={t('marketingGroups.members.loadError')} error={members.error} onRetry={() => void members.refetch()} testId="group-members-error" />
      ) : members.data.items.length === 0 ? (
        <p className="rounded-xl bg-muted/50 p-4 text-sm text-foreground/75" data-testid="group-members-empty">
          {t('marketingGroups.members.empty')}
        </p>
      ) : (
        <>
          <ul role="list" className={cn('divide-y rounded-2xl border bg-card', members.isPlaceholderData && 'opacity-60')}>
            {members.data.items.map((member) => (
              <MemberRow key={member.id} member={member} />
            ))}
          </ul>
          <ListPagination page={page} pageSize={GROUP_MEMBERS_PAGE_SIZE} totalCount={members.data.totalCount} onPageChange={onPageChange} />
        </>
      )}
    </section>
  );
}

function MemberRow({ member }: { member: CrmProfileListItem }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const confirm = useRequestMemberConfirmation();
  const name = member.displayName || member.emailMasked || t('marketingGroups.members.noName');
  const reason = isAudienceReason(member.audienceReason) ? member.audienceReason : null;
  const contactId = member.bestEmailContactId;
  const canAsk = member.canRequestConfirmation === true && Boolean(contactId) && hasPermission('short-rent', 'guest.write');

  return (
    <li className="flex flex-wrap items-center gap-3 p-3 sm:px-4" data-testid="group-member">
      <CrmAvatar name={member.displayName} className="size-9" />
      <div className="min-w-0 flex-1">
        <Link
          to={`/app/short-rent/crm/guests/${encodeURIComponent(member.id)}`}
          className="break-words font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {name}
        </Link>
        {reason ? (
          <p className="flex items-center gap-1.5 text-sm text-foreground/75" data-testid="group-member-reason">
            <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', BAR_COLOR[reason])} />
            {t(`marketingGroups.reasons.${reason}.label`)}
          </p>
        ) : null}
      </div>
      {canAsk && contactId ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={confirm.isPending}
          aria-label={t('marketingGroups.members.confirmLabel', { name })}
          onClick={() => confirm.mutate(contactId)}
          data-testid="group-member-confirm"
        >
          <MailCheck aria-hidden="true" className="size-4" />
          {t('marketingGroups.members.confirm')}
        </Button>
      ) : null}
    </li>
  );
}
