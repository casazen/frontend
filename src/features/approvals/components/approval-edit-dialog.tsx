import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CampaignBodyPreview } from '@/features/approvals/components/campaign-body-preview';
import {
  CAMPAIGN_SUBJECT_MAX_LENGTH,
  MESSAGE_TEXT_MAX_LENGTH,
  editBodyFormatOf,
  editFieldsOf,
  editProblem,
  editedTextOf,
  finalTextOf,
  isCampaign,
  isEdited,
  isLayoutEmail,
  isMessageDraft,
  isReviewReply,
  itemIsGone,
  originActionErrorOf,
  parseCampaignText,
  type EditFields,
} from '@/features/approvals/lib/approval-model';
import { isHtmlBody, messageDocument } from '@/features/marketing/studio/email-document';
import { PublishReplyDialog } from '@/features/messages/components/publish-reply-dialog';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import type { useEditItem, useSaveAndApproveItem } from '@/queries/approvalQueue';
import { invalidateReviews } from '@/queries/use-ota-reviews';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import { REVIEW_REPLY_MAX_LENGTH } from '@/types/review.types';

interface ApprovalEditDialogProps {
  item: ApprovalQueueItem | null;
  edit: ReturnType<typeof useEditItem>;
  saveAndApprove: ReturnType<typeof useSaveAndApproveItem>;
  onClose: () => void;
  onApproved: (item: ApprovalQueueItem) => void;
  onApproveFailed: (id: string, originCode: string) => void;
}

/**
 * Edit the text of an item before deciding (AC-NF68-2): a message or any other text in one field, a campaign as its subject line and its body (the API
 * keeps a campaign as the subject, a blank line and the body). The original stays visible above the field and can be put back; «Save» keeps the edit
 * for later and «Save and approve» approves it in one step, so what goes out is the edited text. For the draft of the public reply to a review (`ReviewReply`) that step
 * asks first, with the exact words, because a public reply cannot be taken back (E05/F06/US02), and the reviews are read again whatever came of it.
 */
export function ApprovalEditDialog({ item, edit, saveAndApprove, onClose, onApproved, onApproveFailed }: ApprovalEditDialogProps) {
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {item ? (
        <EditDialogBody
          key={item.id}
          item={item}
          edit={edit}
          saveAndApprove={saveAndApprove}
          onClose={onClose}
          onApproved={onApproved}
          onApproveFailed={onApproveFailed}
        />
      ) : null}
    </Dialog>
  );
}

function EditDialogBody({ item, edit, saveAndApprove, onClose, onApproved, onApproveFailed }: Omit<ApprovalEditDialogProps, 'item'> & { item: ApprovalQueueItem }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [initial] = useState<EditFields>(() => editFieldsOf(item, finalTextOf(item)));
  const [fields, setFields] = useState<EditFields>(initial);
  const [attempted, setAttempted] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const busy = edit.isPending || saveAndApprove.isPending;
  const campaign = isCampaign(item);
  const problem = editProblem(item, fields);
  const sameAs = (other: EditFields) => editedTextOf(item, fields) === editedTextOf(item, other) && fields.bodyKind === other.bodyKind;
  const changed = !sameAs(initial);
  const original = editFieldsOf(item, item.contentText);
  const differsFromOriginal = !sameAs(original);
  const layout = campaign && fields.bodyKind === 'html';
  const originalCampaign = campaign ? parseCampaignText(item.contentText) : null;
  const originalIsFrame = originalCampaign !== null && isHtmlBody(originalCampaign.body);
  // A laid-out body is already shown as a frame in its field: the original is shown again only when it differs.
  const showOriginal = !(layout && originalIsFrame && !isEdited(item));
  const textLength = fields.text.trim().length;

  const reviewReply = isReviewReply(item);
  let description = t('approval.edit.description');
  if (isMessageDraft(item)) description = t('approval.edit.descriptionMessage');
  else if (layout) description = showOriginal ? t('approval.edit.descriptionCampaignLayout') : t('approval.edit.descriptionCampaignSubject');
  else if (campaign) description = t('approval.edit.descriptionCampaign');
  else if (reviewReply) description = t('approval.edit.descriptionReview');

  const update = (patch: Partial<EditFields>) => {
    setFields((current) => ({ ...current, ...patch }));
    setRefused(null);
  };

  const failed = (error: unknown) => {
    const originCode = originActionErrorOf(error);
    if (originCode !== undefined) {
      onApproveFailed(item.id, originCode);
      onClose();
    } else if (itemIsGone(error)) {
      onClose();
    } else if (getHttpStatus(error) === 422) {
      setRefused(getProblemMessage(error, t) ?? t('approval.edit.invalid'));
    }
  };

  const publish = async (text: string) => {
    try {
      const approved = await saveAndApprove.mutateAsync({ id: item.id, text });
      onApproved(approved);
      onClose();
    } catch (error) {
      failed(error);
    } finally {
      invalidateReviews(queryClient);
    }
  };

  const submit = (approve: boolean) => {
    setAttempted(true);
    if (problem) return;

    const text = editedTextOf(item, fields);
    const bodyFormat = editBodyFormatOf(item, fields, original);
    if (approve) {
      if (reviewReply) {
        setConfirming(text);
        return;
      }
      saveAndApprove.mutate(
        { id: item.id, text, bodyFormat },
        {
          onSuccess: (approved) => {
            onApproved(approved);
            onClose();
          },
          onError: failed,
        },
      );
      return;
    }
    edit.mutate({ id: item.id, text, bodyFormat }, { onSuccess: onClose, onError: failed });
  };

  const problemFor = (field: 'text' | 'subject' | 'body'): string | undefined => {
    if (problem?.field === field && attempted) {
      return t(problem.key, problem.max === undefined ? undefined : { max: problem.max });
    }
    let refusedField: 'text' | 'subject' | 'body' = 'text';
    if (campaign) refusedField = layout ? 'subject' : 'body';
    return field === refusedField ? (refused ?? undefined) : undefined;
  };

  return (
    <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto" data-testid="approval-edit-dialog">
      <DialogHeader>
        <DialogTitle>{t('approval.edit.title')}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {showOriginal ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">{t('approval.edit.original')}</p>
            {/* A region that scrolls takes the focus, so that the keyboard can read all of it; a frame scrolls on its own, inside a bounded height. */}
            <div
              role="region"
              tabIndex={0}
              aria-label={t('approval.edit.original')}
              className={
                originalIsFrame
                  ? 'break-words rounded-md bg-muted p-3 text-sm'
                  : 'max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-sm'
              }
              data-testid="approval-edit-original"
            >
              {originalIsFrame && originalCampaign ? (
                <CampaignBodyPreview subject={originalCampaign.subject} body={originalCampaign.body} frameClassName="h-64" />
              ) : (
                item.contentText
              )}
            </div>
          </div>
        ) : null}

        {campaign ? (
          <>
            <Field
              label={t('approval.edit.subjectLabel')}
              counter={`${fields.subject.trim().length}/${CAMPAIGN_SUBJECT_MAX_LENGTH}`}
              error={problemFor('subject')}
            >
              <Input value={fields.subject} onChange={(event) => update({ subject: event.target.value })} readOnly={busy} />
            </Field>
            {layout ? (
              <div className="space-y-1.5" data-testid="approval-edit-layout">
                <p className="text-sm font-medium">{t('approval.edit.bodyLabel')}</p>
                <iframe
                  title={t('approval.edit.bodyLabel')}
                  sandbox=""
                  referrerPolicy="no-referrer"
                  srcDoc={messageDocument(fields.body)}
                  className="block h-64 w-full rounded-md border-0 bg-white ring-1 ring-border"
                />
                <p className="text-sm text-muted-foreground" data-testid="approval-edit-layout-hint">
                  {isLayoutEmail(fields.body) ? t('marketingViewer.approval.layoutHint') : t('approval.edit.campaignHtmlReadOnly')}
                </p>
              </div>
            ) : (
              <Field
                label={t('approval.edit.bodyLabel')}
                hint={fields.bodyKind === 'paragraphs' ? t('approval.edit.campaignTextHint') : t('approval.edit.campaignHint')}
                error={problemFor('body')}
              >
                <Textarea rows={8} value={fields.body} onChange={(event) => update({ body: event.target.value })} readOnly={busy} />
              </Field>
            )}
          </>
        ) : (
          <Field
            label={t('approval.edit.textLabel')}
            counter={isMessageDraft(item) ? `${textLength}/${MESSAGE_TEXT_MAX_LENGTH}` : reviewReply ? `${textLength}/${REVIEW_REPLY_MAX_LENGTH}` : undefined}
            error={problemFor('text')}
          >
            <Textarea rows={8} value={fields.text} onChange={(event) => update({ text: event.target.value })} readOnly={busy} />
          </Field>
        )}

        {differsFromOriginal ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => update(original)} disabled={busy}>
            {t('approval.edit.restore')}
          </Button>
        ) : null}
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          {t('shared.cancel')}
        </Button>
        <Button type="button" variant="outline" onClick={() => submit(false)} disabled={busy || !changed} loading={edit.isPending}>
          {t('approval.action.save')}
        </Button>
        <Button type="button" onClick={() => submit(true)} disabled={busy && !saveAndApprove.isPending} loading={saveAndApprove.isPending}>
          {reviewReply ? t('reviews.thread.draft.saveAndPublish') : t('approval.action.saveAndApprove')}
        </Button>
      </DialogFooter>

      {reviewReply ? (
        <PublishReplyDialog
          text={confirming}
          isLoading={saveAndApprove.isPending}
          onClose={() => setConfirming(null)}
          onConfirm={async () => {
            if (confirming !== null) await publish(confirming);
          }}
        />
      ) : null}
    </DialogContent>
  );
}
