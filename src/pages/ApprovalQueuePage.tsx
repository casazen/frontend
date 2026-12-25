import { Suspense, lazy, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AgentApproval } from '@/features/agents/places/agent-approval';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { ApprovalDecidedList } from '@/features/approvals/components/approval-decided-list';
import { ApprovalEditDialog } from '@/features/approvals/components/approval-edit-dialog';
import { ApprovalItemCard } from '@/features/approvals/components/approval-item-card';
import { ApprovalRejectDialog } from '@/features/approvals/components/approval-reject-dialog';
import { AGENT_ACTION_TYPE, ASSISTANT_REQUEST, FILTERABLE_KINDS, approvalKindOf, approvalTypeLabel, failureCodeOf, finalTextOf, isCampaign, isReviewReply, originActionErrorOf } from '@/features/approvals/lib/approval-model';
import { PublishReplyDialog } from '@/features/messages/components/publish-reply-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { invalidateQueue, useApproveItem, useEditItem, usePendingApprovals, useRejectItem, useSaveAndApproveItem } from '@/queries/approvalQueue';
import { invalidateReviews } from '@/queries/use-ota-reviews';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';

const matchesType = (item: ApprovalQueueItem, typeFilter: string) => typeFilter === 'all' || approvalKindOf(item) === typeFilter;

const ContentStudioDialog = lazy(() => import('@/features/marketing/studio/content-studio').then((module) => ({ default: module.ContentStudioDialog })));

/**
 * The queue of the items that wait for a decision (NF-06, NF-68): the drafts of messages the assistant wrote, the campaigns, the texts of the AI. Each item
 * is read, edited, approved or rejected here; approving runs what the item was waiting for and says what it did, a failed action keeps the item open with a
 * retry, and a rejection keeps its reason. The page asks `approval.decide` (the route). A new item shows up within a minute without a reload.
 *
 * The draft of the public reply to a review (E05/F06/US02, `ReviewReply`) is the one item that cannot be taken back once approved: its approval, from the card and from
 * «Salva e approva», asks the same question as the page of the review (`PublishReplyDialog`, with the exact words) before anything is published, and the reviews are
 * read again whatever came of it.
 */
export function ApprovalQueuePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { flags, aiAccess } = useFeatureFlags();
  const agents = useAgentsOn().on;
  const { data: items, isLoading, error, isFetching, refetch } = usePendingApprovals();
  const approveItem = useApproveItem();
  const editItem = useEditItem();
  const saveAndApproveItem = useSaveAndApproveItem();
  const rejectItem = useRejectItem();

  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [editing, setEditing] = useState<ApprovalQueueItem | null>(null);
  const [studioAssetId, setStudioAssetId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<ApprovalQueueItem | null>(null);
  const [publishing, setPublishing] = useState<ApprovalQueueItem | null>(null);
  const [decided, setDecided] = useState<ApprovalQueueItem[]>([]);
  const [failures, setFailures] = useState<Record<string, string>>({});

  // `?item=<id>`, from a to-do about one item: that item comes first, so it is what the page opens on.
  const askedId = useSearchParams()[0].get('item');
  const filteredItems = useMemo(
    () => (items ?? [])
      .filter((item) => (aiAccess !== false || isCampaign(item)) && matchesType(item, typeFilter))
      .sort((a, b) => Number(b.id === askedId) - Number(a.id === askedId)),
    [items, typeFilter, aiAccess, askedId],
  );

  const busy = approveItem.isPending || editItem.isPending || saveAndApproveItem.isPending || rejectItem.isPending;
  const approvingId = approveItem.isPending ? approveItem.variables : undefined;

  const clearFailure = (id: string) => {
    setFailures((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const noteFailure = (id: string, code: string) => setFailures((current) => ({ ...current, [id]: code }));

  // A campaign made in the content studio keeps its layout only there: its edit opens the studio, and what is saved becomes the edit of the item.
  const studioAssetOf = (item: ApprovalQueueItem) => (flags.marketingContentStudio && isCampaign(item) ? (item.studioAssetId ?? null) : null);

  const handleEdit = (item: ApprovalQueueItem) => {
    const assetId = studioAssetOf(item);
    if (assetId) setStudioAssetId(assetId);
    else setEditing(item);
  };

  const noteDecided = (item: ApprovalQueueItem) => {
    clearFailure(item.id);
    setDecided((current) => [item, ...current.filter((candidate) => candidate.id !== item.id)]);
  };

  const handleApprove = (item: ApprovalQueueItem) => {
    clearFailure(item.id);
    if (isReviewReply(item)) {
      setPublishing(item);
      return;
    }
    approveItem.mutate(item.id, {
      onSuccess: noteDecided,
      onError: (failure) => {
        const code = originActionErrorOf(failure);
        if (code !== undefined) noteFailure(item.id, code);
      },
    });
  };

  // The host confirmed the question: the reply is approved (published). Whatever came of it the dialog closes (the toast of the hook and the card tell the rest) and the reviews are
  // read again, because the review keeps where the reply stands (published, to check, refused with its reason).
  const publishReply = async (item: ApprovalQueueItem) => {
    try {
      noteDecided(await approveItem.mutateAsync(item.id));
    } catch (failure) {
      const code = originActionErrorOf(failure);
      if (code !== undefined) noteFailure(item.id, code);
    } finally {
      invalidateReviews(queryClient);
    }
  };

  const publishingItem = publishing === null ? null : ((items ?? []).find((candidate) => candidate.id === publishing.id) ?? publishing);

  if (isLoading) {
    return <LoadingScreen message={t('approval.queue.loading')} />;
  }

  // A reading that failed while the list is on the screen (the minute poll) leaves the list as it is: only a page with nothing to show is an error,
  // and it keeps its title and its tabs, so that the other queue of decisions is still one click away.
  const loadFailed = Boolean(error) && !items;
  const waiting = items ?? [];

  return (
    <>
      <div className="workspace-page space-y-6">
        <PageHeader title={t('approval.queue.title')} description={t('approval.queue.description')} />

        {loadFailed ? (
          <Alert variant="danger" title={t('shared.error')} icon={AlertCircle} action={<Button type="button" variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>{t('approval.action.retry')}</Button>}>
            {t('approval.queue.loadError')}
          </Alert>
        ) : (
          <>
            {(waiting.length > 0 || decided.length > 0) && (
              <FilterRow
                testId="approval-filter-row"
                label={t('listView.filters.title')}
                pillsLabel={t('approval.filter.type')}
                pillsTestId="type-filter"
                pills={['all', ...FILTERABLE_KINDS.filter((type) => (aiAccess !== false || type === 'Campaign') && (agents || type !== AGENT_ACTION_TYPE) && ((agents && flags.agentMcp) || type !== ASSISTANT_REQUEST))].map((type) => (
                  <FilterPill
                    key={type}
                    aria-pressed={typeFilter === type}
                    count={waiting.filter((item) => (aiAccess !== false || isCampaign(item)) && matchesType(item, type)).length}
                    onClick={() => setTypeFilter(type)}
                    data-testid={`type-filter-${type}`}
                  >
                    {type === 'all' ? t('approval.filter.allTypes') : approvalTypeLabel(type, t)}
                  </FilterPill>
                ))}
              />
            )}

            {filteredItems.length === 0 ? (
              <Alert variant="info" title={t('approval.queue.emptyTitle')} icon={AlertCircle}>
                {waiting.length > 0 ? t('approval.queue.emptyFiltered') : t('approval.queue.emptyQueue')}
              </Alert>
            ) : (
              <div className="space-y-4">
                {filteredItems.map((item) => agents && item.itemType === AGENT_ACTION_TYPE ? (
                  <AgentApproval
                    key={item.id}
                    item={item}
                    failure={failures[item.id] ?? failureCodeOf(item)}
                    busy={busy}
                    approving={approvingId === item.id}
                    onApprove={handleApprove}
                    onReject={setRejecting}
                  />
                ) : (
                  <ApprovalItemCard
                    key={item.id}
                    item={item}
                    failureCode={failures[item.id]}
                    busy={busy}
                    approving={approvingId === item.id}
                    editInStudio={studioAssetOf(item) !== null}
                    onApprove={handleApprove}
                    onEdit={handleEdit}
                    onReject={setRejecting}
                  />
                ))}
              </div>
            )}

            <ApprovalDecidedList items={decided.filter((item) => (aiAccess !== false || isCampaign(item)) && matchesType(item, typeFilter))} />
          </>
        )}
      </div>

      <ApprovalEditDialog
        item={editing}
        edit={editItem}
        saveAndApprove={saveAndApproveItem}
        onClose={() => setEditing(null)}
        onApproved={noteDecided}
        onApproveFailed={noteFailure}
      />
      {studioAssetId ? (
        <Suspense fallback={null}>
          <ContentStudioDialog
            assetId={studioAssetId}
            notice={t('marketingHub.studio.pendingNotice')}
            onOpenChange={(open) => {
              if (!open) setStudioAssetId(null);
            }}
            onSaved={() => void invalidateQueue(queryClient)}
          />
        </Suspense>
      ) : null}
      <ApprovalRejectDialog item={rejecting} reject={rejectItem} onClose={() => setRejecting(null)} onRejected={noteDecided} />
      <PublishReplyDialog
        text={publishingItem === null ? null : finalTextOf(publishingItem)}
        isLoading={approveItem.isPending}
        onClose={() => setPublishing(null)}
        onConfirm={async () => {
          if (publishingItem !== null) await publishReply(publishingItem);
        }}
      />
    </>
  );
}
