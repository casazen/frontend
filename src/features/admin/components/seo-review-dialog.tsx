import { useState, type ReactNode } from 'react';
import { Ban, ExternalLink, Pencil, RefreshCw, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AiContentNotice } from '@/components/shared/ai-content-notice';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { cn, formatDate } from '@/lib/utils';
import { useApproveSeoRevision, useGenerateSeoPages, useSaveSeoDraft, useSeoPageDetail } from '@/queries/use-admin-seo';
import type { SeoPageAdmin, SeoReviewEvent, SeoRevisionPreview } from '@/types/seo.types';
import { contentStatusKey, isAiWrittenContent, isPublishableContent, SEO_PAGE_TYPE_KEY, SEO_REVIEW_NOTE_MAX_LENGTH } from './seo-review-helpers';
import { SeoPublicationBadge } from './seo-status';

interface SeoReviewDialogProps {
  pageId: string | null;
  onClose: () => void;
  onConfigureAi: () => void;
  onWithdraw: (page: SeoPageAdmin) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  asPanel?: boolean;
}

/** On a phone the actions of the text are rows one under the other, as in the sheet of the board. */
const ACTION = 'max-md:h-auto max-md:min-h-12 max-md:w-full max-md:justify-start max-md:rounded-none max-md:border-0 max-md:border-b max-md:border-b-border max-md:bg-transparent max-md:px-1 max-md:text-[15px] max-md:font-medium max-md:shadow-none';
const EMPTY_REVIEW = { revisionId: '', confirmed: false, legal: false, note: '' };

export function SeoReviewDialog({ pageId, onClose, onConfigureAi, onWithdraw, onPrevious, onNext, asPanel = false }: SeoReviewDialogProps) {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useSeoPageDetail(pageId);
  const approveMutation = useApproveSeoRevision();
  const generateMutation = useGenerateSeoPages();
  const saveDraft = useSaveSeoDraft();
  const [typed, setTyped] = useState(EMPTY_REVIEW);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftBody, setDraftBody] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftMeta, setDraftMeta] = useState('');

  const page = data?.page;
  const pending = data?.pendingRevision ?? null;
  const revisionId = pending?.id ?? '';
  // What was confirmed is about one text: another page, or a newer revision, starts from nothing.
  const review = typed.revisionId === revisionId ? typed : { ...EMPTY_REVIEW, revisionId };
  const editing = pageId !== null && editingId === pageId;
  const pendingPublishable = pending !== null && isPublishableContent(pending.contentStatus);
  const canApprove = pendingPublishable && review.confirmed && (review.legal || !page?.counselRequired) && !editing && !approveMutation.isPending;

  function close() {
    setEditingId(null);
    setTyped(EMPTY_REVIEW);
    onClose();
  }

  function openEditor() {
    setDraftBody(pending?.bodyHtml || data?.publishedRevision?.bodyHtml || '');
    setDraftTitle(page?.title ?? '');
    setDraftMeta('');
    setEditingId(pageId);
  }

  function handleRegenerate() {
    if (!page) return;
    generateMutation.mutate({ comuneCodes: [page.comuneCode], pageTypes: [page.pageType], forceRegenerate: true });
  }

  function handleSaveDraft() {
    if (!page) return;
    const title = draftTitle.trim();
    const meta = draftMeta.trim();
    saveDraft.mutate(
      { pageId: page.id, body: { bodyHtml: draftBody, ...(title ? { title } : {}), ...(meta ? { metaDescription: meta } : {}) } },
      { onSuccess: () => setEditingId(null) },
    );
  }

  function handleApprove() {
    if (!page || !pending) return;
    const note = review.note.trim();
    approveMutation.mutate(
      { pageId: page.id, body: { revisionId: pending.id, counselApproved: page.counselRequired && review.legal, readConfirmed: review.confirmed, ...(note ? { note } : {}) } },
      { onSuccess: close },
    );
  }

  const checks = page?.counselRequired
    ? [['legal', 'admin.seo.review.confirmCounsel'], ['confirmed', 'admin.seo.review.confirmReview']] as const
    : [['confirmed', 'admin.seo.review.confirmReview']] as const;

  const content = isLoading ? (
    <p className="py-6 text-center text-muted-foreground">{t('admin.seo.review.loading')}</p>
  ) : isError || !data || !page ? (
    <p className="py-6 text-center text-destructive" data-testid="seo-review-error">{t('admin.seo.review.loadError')}</p>
  ) : (
    <div className="space-y-4">
      <PanelSection title={t('admin.seo.review.pendingHeading')} testId="seo-review-pending">
        {editing ? (
          <div className="space-y-3" data-testid="seo-draft-editor">
            <p className="text-xs text-muted-foreground">{t('admin.seo.review.draftHelp')}</p>
            <div className="space-y-1">
              <Label htmlFor="seo-draft-title">{t('admin.seo.review.draftTitle')}</Label>
              <Input id="seo-draft-title" value={draftTitle} maxLength={300} onChange={(event) => setDraftTitle(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="seo-draft-meta">{t('admin.seo.review.draftMeta')}</Label>
              <Input id="seo-draft-meta" value={draftMeta} maxLength={500} placeholder={t('admin.seo.review.draftMetaPlaceholder')} onChange={(event) => setDraftMeta(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="seo-draft-body">{t('admin.seo.review.draftBody')}</Label>
              <Textarea id="seo-draft-body" value={draftBody} maxLength={100000} rows={12} onChange={(event) => setDraftBody(event.target.value)} data-testid="seo-draft-body" />
            </div>
          </div>
        ) : (
          <RevisionText revision={pending} title={page.title} published={false} emptyText={t('admin.seo.review.noPending')} testId="seo-review-pending" />
        )}
        {pending && !pendingPublishable && (
          <p className="text-sm text-destructive" data-testid="seo-review-not-publishable">{t('admin.seo.review.notPublishable')}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 max-md:gap-0">
          {editing ? (
            <Button size="sm" variant="ink" className="max-md:min-h-12 max-md:w-full" onClick={handleSaveDraft} disabled={saveDraft.isPending || draftBody.trim().length === 0} data-testid="seo-draft-save">
              {t('admin.seo.review.draftSave')}
            </Button>
          ) : (
            <Button size="sm" variant="outline" className={ACTION} onClick={handleRegenerate} disabled={generateMutation.isPending} data-testid="seo-review-regenerate">
              <RefreshCw className="size-4" aria-hidden="true" />{t('admin.seo.review.regenerate')}
            </Button>
          )}
          <Button size="sm" variant="outline" className={ACTION} onClick={() => (editing ? setEditingId(null) : openEditor())} data-testid="seo-review-edit">
            {editing ? null : <Pencil className="size-4" aria-hidden="true" />}{editing ? t('admin.seo.review.draftCancel') : t('admin.seo.review.edit')}
          </Button>
          <Button size="sm" variant="ghost" className={ACTION} onClick={onConfigureAi} data-testid="seo-review-configure-ai">
            <Settings className="size-4" aria-hidden="true" />{t('admin.seo.review.configureAi')}
          </Button>
          {page.isPublished && page.publicPath ? (
            <Button size="sm" variant="ghost" className={cn(ACTION, 'md:hidden')} asChild>
              <a href={page.publicUrl ?? page.publicPath} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" aria-hidden="true" />{t('admin.seo.table.openPublic')}
              </a>
            </Button>
          ) : null}
          {page.isPublished ? (
            <Button size="sm" variant="ghost" className={cn(ACTION, 'text-danger-foreground md:hidden')} onClick={() => onWithdraw(page)}>
              <Ban className="size-4" aria-hidden="true" />{`${t('admin.seo.table.withdraw')}…`}
            </Button>
          ) : null}
        </div>
      </PanelSection>

      <PanelSection title={t('admin.seo.review.publishedHeading')} testId="seo-review-published">
        <RevisionText revision={data.publishedRevision} title={page.title} published emptyText={t('admin.seo.review.notPublished')} testId="seo-review-published" />
        {page.isPublished && page.publicPath ? (
          <a href={page.publicUrl ?? page.publicPath} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] text-primary-text underline underline-offset-4 [overflow-wrap:anywhere] max-md:hidden">
            {page.publicPath}<ExternalLink className="size-3.5 shrink-0" aria-hidden="true" /><span className="sr-only">{t('listView.row.newTab')}</span>
          </a>
        ) : null}
      </PanelSection>

      {pendingPublishable && (
        <PanelSection title={t('admin.seo.review.approval')}>
          {page.counselRequired && <Alert variant="warning" className="p-3 text-[13px]">{t('admin.seo.review.counselHint')}</Alert>}
          {checks.map(([field, label]) => (
            <Label key={field} className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-normal leading-snug pointer-coarse:min-h-11">
              <Checkbox checked={review[field]} onCheckedChange={(value) => setTyped({ ...review, [field]: value === true })} data-testid={`seo-review-${field}`} />
              {t(label)}
            </Label>
          ))}
          <div className="space-y-1">
            <Label htmlFor="seo-review-note">{t('admin.seo.review.noteLabel')}</Label>
            <Textarea id="seo-review-note" rows={1} className="min-h-11" value={review.note} maxLength={SEO_REVIEW_NOTE_MAX_LENGTH}
              placeholder={t('admin.seo.review.notePlaceholder')} onChange={(event) => setTyped({ ...review, note: event.target.value })} />
          </div>
        </PanelSection>
      )}

      <ReviewHistory events={data.reviewHistory} />
    </div>
  );

  const actions = (
    <>
      <Button variant="outline" size="sm" className="me-auto max-md:hidden" onClick={close}>{t('admin.seo.review.close')}</Button>
      {pendingPublishable && !editing && (
        <Button variant="ink" size="sm" className="max-md:min-h-12 max-md:w-full" onClick={handleApprove} disabled={!canApprove} data-testid="seo-review-approve">
          {t('admin.seo.review.approve')}
        </Button>
      )}
    </>
  );
  const title = page ? t('admin.seo.review.title', { title: `${page.comuneName} · ${t(SEO_PAGE_TYPE_KEY[page.pageType])}` }) : t('admin.seo.review.loading');
  const status = page ? <SeoPublicationBadge page={page} /> : undefined;

  if (asPanel) {
    return (
      <ListPanel open={pageId !== null} onOpenChange={(open) => !open && close()} testId="seo-review-dialog" wide nav eyebrow={t('admin.seo.review.eyebrow')}
        title={title} status={status} description={t('admin.seo.review.description')} onPrevious={onPrevious} onNext={onNext} footer={actions}>
        {content}
      </ListPanel>
    );
  }

  return (
    <Dialog open={pageId !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" data-testid="seo-review-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('admin.seo.review.description')}</DialogDescription>
        </DialogHeader>
        {content}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RevisionTextProps {
  revision: SeoRevisionPreview | null;
  title: string;
  published: boolean;
  emptyText: string;
  testId: string;
}

function RevisionText({ revision, title, published, emptyText, testId }: RevisionTextProps): ReactNode {
  const { t } = useTranslation();
  if (!revision) return <p className="text-[13px] text-muted-foreground">{emptyText}</p>;
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {[
          t('admin.seo.review.generatedAt', { date: formatDate(revision.generatedAt) }),
          revision.promptVersion ? t('admin.seo.review.promptVersion', { version: revision.promptVersion }) : null,
          t(contentStatusKey(revision.contentStatus, published)),
        ].filter(Boolean).join(' · ')}
      </p>
      {revision.bodyHtml ? (
        <>
          <AiContentNotice visible={isAiWrittenContent(revision.contentStatus)} kind={published ? 'seo' : 'draft'} />
          <div className="space-y-1.5 rounded-md border p-3 text-[13px]">
            <p className="font-semibold">{title}</p>
            <article className="prose prose-sm prose-neutral max-w-none text-[13px] dark:prose-invert" dangerouslySetInnerHTML={{ __html: sanitizeHtml(revision.bodyHtml) }} data-testid={`${testId}-body`} />
          </div>
        </>
      ) : null}
    </>
  );
}

function ReviewHistory({ events }: { events: SeoReviewEvent[] }) {
  const { t } = useTranslation();
  return (
    <PanelSection title={t('admin.seo.review.history')} testId="seo-review-history">
      {events.length === 0 ? <p className="text-[13px] text-muted-foreground">{t('admin.seo.review.historyEmpty')}</p> : (
        <ul className="space-y-2.5 text-sm">
          {events.map((event) => {
            const approved = event.action === 'Approved';
            return (
              <li key={`${event.action}-${event.occurredAt}`} className="flex items-baseline gap-3">
                <span aria-hidden="true" className={cn('size-2 shrink-0 self-center rounded-full', approved ? 'bg-success-foreground' : 'bg-input')} />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {t(approved ? 'admin.seo.review.historyApproved' : 'admin.seo.review.historyWithdrawn', { actor: event.actorName || event.actorUserId })}
                  {event.note ? ` · ${t('admin.seo.review.historyNote', { note: event.note })}` : null}
                </span>
                <time dateTime={event.occurredAt} className="shrink-0 text-xs text-muted-foreground">{formatDate(event.occurredAt)}</time>
              </li>
            );
          })}
        </ul>
      )}
    </PanelSection>
  );
}
