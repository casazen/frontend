import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { CampaignBodyPreview } from '@/features/approvals/components/campaign-body-preview';
import {
  approvalKindOf,
  approvalTypeLabel,
  asksAgain,
  confidenceView,
  failureCodeOf,
  finalTextOf,
  isCampaign,
  isEdited,
  isMessageDraft,
  isReviewReply,
  originErrorMessage,
  parseCampaignText,
  situationLabel,
} from '@/features/approvals/lib/approval-model';
import { messageThreadPath, reviewThreadPath } from '@/lib/message-hub-routes';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';

const EXPIRY_FORMAT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };

interface ApprovalItemCardProps {
  item: ApprovalQueueItem;
  failureCode?: string;
  busy: boolean;
  approving: boolean;
  editInStudio?: boolean;
  onApprove: (item: ApprovalQueueItem) => void;
  onEdit: (item: ApprovalQueueItem) => void;
  onReject: (item: ApprovalQueueItem) => void;
}

function ItemText({ item }: { item: ApprovalQueueItem }) {
  const text = finalTextOf(item);
  const campaign = isCampaign(item) ? parseCampaignText(text) : null;

  return (
    <div className="break-words rounded-md bg-muted p-4 text-sm" data-testid="approval-item-text">
      {campaign ? (
        <CampaignBodyPreview subject={campaign.subject} body={campaign.body} testId="approval-item-email" />
      ) : (
        <p className="whitespace-pre-wrap">{text}</p>
      )}
    </div>
  );
}

function OriginalText({ item }: { item: ApprovalQueueItem }) {
  const campaign = isCampaign(item) ? parseCampaignText(item.contentText) : null;
  if (campaign) {
    return (
      <div className="mt-1 break-words rounded-md border border-dashed p-3" data-testid="approval-item-original">
        <CampaignBodyPreview subject={campaign.subject} body={campaign.body} frameClassName="h-64" testId="approval-item-original-email" />
      </div>
    );
  }
  return (
    <div className="mt-1 whitespace-pre-wrap break-words rounded-md border border-dashed p-3" data-testid="approval-item-original">
      {item.contentText}
    </div>
  );
}

/**
 * One item waiting for a decision (NF-68): its type, for the draft of a message the situation and how sure the assistant is (in words, with the
 * number), the link to the conversation, the exact text with the edit marked and the original within reach, and Approve, Edit and Reject. When the
 * action the item was waiting for failed, the item stays here with the reason in plain words and a retry (AC-NF68-1).
 */
export function ApprovalItemCard({ item, failureCode, busy, approving, editInStudio = false, onApprove, onEdit, onReject }: ApprovalItemCardProps) {
  const { t, i18n } = useTranslation();
  const draft = isMessageDraft(item);
  const edited = isEdited(item);
  const confidence = confidenceView(item.confidenceScore);
  const failure = failureCode ?? failureCodeOf(item);
  const expires = formatRomeDateTime(item.expiresAt, i18n.language, EXPIRY_FORMAT);

  const reviewReply = isReviewReply(item);

  let hint: string | null = null;
  if (draft) hint = t('approval.hint.messageDraft');
  else if (isCampaign(item)) hint = t('approval.hint.campaign');
  else if (reviewReply) hint = t('approval.hint.reviewReply');

  let approveLabel = t('approval.action.approve');
  if (failure && !asksAgain(failure)) approveLabel = t('approval.action.retry');
  else if (draft) approveLabel = t('approval.action.approveAndSend');
  else if (reviewReply) approveLabel = t('approval.action.approveAndPublish');

  return (
    <Card data-testid="approval-item" data-guide="approve" data-item-id={item.id} data-item-type={item.itemType}>
      <CardHeader>
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold leading-none tracking-tight">
          <span>{approvalTypeLabel(approvalKindOf(item), t)}</span>
          {item.isAiGenerated ? (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Sparkles aria-hidden="true" className="h-3 w-3" />
              {t('approval.ai_generated')}
            </Badge>
          ) : null}
          {edited ? (
            <Badge variant="outline" data-testid="approval-item-edited">
              {t('approval.edited')}
            </Badge>
          ) : null}
        </h2>
        <CardDescription>
          {t('approval.status.pending')} • {t('approval.expires')}: {expires}
        </CardDescription>
        {draft && (item.situationCode || confidence) ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm" data-testid="approval-item-draft-meta">
            {item.situationCode ? (
              <span>
                <span className="text-muted-foreground">{t('approval.situation.label')}: </span>
                <span className="font-medium">{situationLabel(item.situationCode, t, i18n)}</span>
              </span>
            ) : null}
            {confidence ? (
              <Badge variant="outline" className="flex items-center gap-1" data-testid="approval-item-confidence" data-level={confidence.level}>
                {confidence.level === 'high' ? <CheckCircle2 aria-hidden="true" className="h-3 w-3" /> : <AlertTriangle aria-hidden="true" className="h-3 w-3" />}
                {t('approval.confidence.label', {
                  level: confidence.level === 'high' ? t('approval.confidence.high') : t('approval.confidence.low'),
                  percent: confidence.percent,
                })}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="text-sm font-medium text-muted-foreground">{edited ? t('approval.contentEdited') : t('approval.content')}</div>
          <ItemText item={item} />
          {edited ? (
            <details className="text-sm">
              <summary className="flex min-h-11 cursor-pointer items-center text-muted-foreground underline-offset-4 hover:underline">
                {t('approval.contentShowOriginal')}
              </summary>
              <OriginalText item={item} />
            </details>
          ) : null}
        </div>

        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}

        {failure ? (
          <Alert variant="danger" title={t('approval.action.originFailed')} data-testid="approval-item-failure">
            <p>{originErrorMessage(failure, t)}</p>
            {asksAgain(failure) ? null : <p className="mt-1">{t('approval.action.originFailedHint')}</p>}
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => onApprove(item)} loading={approving} disabled={busy && !approving}>
            {approveLabel}
          </Button>
          <Button variant="outline" size="sm" onClick={() => onEdit(item)} disabled={busy}>
            {editInStudio ? t('approval.action.editInStudio') : t('approval.action.edit')}
          </Button>
          <Button variant="danger-outline" size="sm" onClick={() => onReject(item)} disabled={busy}>
            {t('approval.action.reject')}
          </Button>
          {draft && item.threadKey ? (
            <Button asChild variant="ghost" size="sm" className="sm:ml-auto">
              <Link to={messageThreadPath(item.threadKey)}>{t('approval.thread.open')}</Link>
            </Button>
          ) : null}
          {reviewReply && item.threadKey ? (
            <Button asChild variant="ghost" size="sm" className="sm:ml-auto">
              <Link to={reviewThreadPath(item.threadKey)}>{t('approval.review.open')}</Link>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
