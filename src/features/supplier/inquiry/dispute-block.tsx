import { supplierServicePrice } from '../requests/request-model';
import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Circle, Wrench } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { isFeatureEnabled } from '@/config/feature-flags';
import { DisputeAiDecision, DisputeReviewRequest } from '@/features/service-requests/guarantee/dispute-ai-decision';
import { photosOf, usePhotoUpload } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { DisputePhotoGallery, PhotoFailures, PhotoPickButton } from '@/features/service-requests/guarantee/dispute-photos';
import { InterventionPhotos } from '@/features/service-requests/interventions/intervention-parts';
import { attachedProof, attachedProofText, checklistLabel } from '@/features/service-requests/lib/work-proof';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useNow } from '@/hooks/use-now';
import { useAddSupplierDisputePhoto, useReplySupplierDispute, useRequestSupplierDisputeReview, useSupplierDispute } from '@/queries/supplier/use-inquiry';
import { formatRomeDateTime, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { DISPUTE_PHOTO_MAX } from '@/types/service-dispute';
import type { ServiceRequestStatus, SupplierServiceRequest } from '@/types/service-request';
import { DISPUTE_REPLY_MAX_LENGTH, type SupplierServiceDispute } from '@/types/supplier-inquiry';
import { formatMoney } from '../services/lib/service-money';

const T = 'supplier.dispute';

const DISPUTABLE: readonly ServiceRequestStatus[] = ['PresoInCarico', 'InCorso', 'Completato', 'Pagato'];
const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);
const KNOWN_STATES = new Set(['AwaitingSupplier', 'AwaitingDecision', 'ResolvedForSupplier', 'ResolvedForCustomer', 'Withdrawn']);
const KNOWN_OPENERS = new Set(['customer', 'host', 'system']);
const OPEN_STATES = new Set(['AwaitingSupplier', 'AwaitingDecision']);

function focusDispute(element: HTMLDivElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView?.({ block: 'start' });
}

export function RequestDispute({ request, suspended, focusOnOpen }: { request: SupplierServiceRequest; suspended: boolean; focusOnOpen?: boolean }) {
  const { flags } = useFeatureFlags();
  const possible = isFeatureEnabled(flags, 'supplierOnlinePayments') && request.paymentMode === 'Online' && (DISPUTABLE.includes(request.status) || closedWithRefund(request));
  const dispute = useSupplierDispute(request.id, possible);
  if (!possible || !dispute.data) return null;
  const block = (
    <DisputeBlock
      request={request}
      dispute={dispute.data}
      suspended={suspended}
      withEvidence={isFeatureEnabled(flags, 'serviceDisputeEvidence')}
      withAi={isFeatureEnabled(flags, 'serviceDisputeAiTriage')}
    />
  );
  if (!focusOnOpen) return block;
  return <div ref={focusDispute} tabIndex={-1} className="scroll-mt-24">{block}</div>;
}

function MoneyLine({ dispute, currency, request }: { dispute: SupplierServiceDispute; currency?: string | null; request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const state = KNOWN_STATES.has(dispute.status) ? dispute.status : 'AwaitingDecision';
  if (state === 'ResolvedForCustomer') {
    const price = supplierServicePrice(request);
    const refund = price != null && dispute.refundCents != null ? Math.min(price, dispute.refundCents) : dispute.refundCents;
    const refundKey = closedWithRefund(request) && request.payment?.status
      ? ['Refunded', 'PartiallyRefunded'].includes(request.payment.status) ? 'serviceGuarantee.serviceRefundDone' : 'serviceGuarantee.serviceRefundPending'
      : `${T}.money.ResolvedForCustomerRefund`;
    return (
      <>
        <p className="break-words font-medium" data-testid="supplier-dispute-money">
          {refund !== null && refund !== undefined ? t(refundKey, { amount: formatMoney(refund, i18n.language, currency) }) : t(`${T}.money.ResolvedForCustomer`)}
        </p>
        <p className="break-words text-sm text-foreground/70">{t(dispute.noShow ? `${T}.noShowWeight` : `${T}.weight`)}</p>
      </>
    );
  }
  return (
    <p className="break-words font-medium" data-testid="supplier-dispute-money">
      {t(`${T}.money.${state}`)}
    </p>
  );
}

function YourProof({ request }: { request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const proof = attachedProof(request);
  if (!proof) return null;
  const time = (instant: string) => formatRomeDateTime(instant, i18n.language, { hour: '2-digit', minute: '2-digit' });
  const items = request.checklist ?? [];
  const after = (request.workPhotos ?? []).filter((photo) => (photo.phase ?? 'After') === 'After');
  const before = (request.workPhotos ?? []).filter((photo) => photo.phase === 'Before');

  return (
    <section className="space-y-2 rounded-xl bg-muted/40 p-3 ring-1 ring-inset ring-border" data-testid="supplier-dispute-proof" aria-label={t(`${T}.proof.title`)}>
      <p className="flex items-center gap-2 font-semibold">
        <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-success-foreground" />
        {t(`${T}.proof.title`)}
      </p>
      <p className="text-sm" data-testid="supplier-dispute-proof-summary">
        {attachedProofText(proof, t)}
      </p>
      {items.length > 0 ? (
        <details>
          <summary className="w-fit cursor-pointer rounded py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring">{t(`${T}.proof.listTimes`)}</summary>
          <ul role="list" className="space-y-1 pb-2 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex min-w-0 items-start gap-2">
                {item.done ? (
                  <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success-foreground" />
                ) : (
                  <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/50" />
                )}
                <span className="min-w-0 break-words">
                  {checklistLabel(item, t)}
                  {item.done && item.doneAt ? <span className="text-foreground/70"> · {time(item.doneAt)}</span> : item.done ? null : <span className="text-foreground/70"> · {t('workProof.itemOpen')}</span>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {before.length > 0 ? <InterventionPhotos request={{ ...request, workPhotos: before }} label={t('workProof.before')} testId="supplier-dispute-proof-before" /> : null}
      {after.length > 0 ? <InterventionPhotos request={{ ...request, workPhotos: after }} label={t('workProof.after')} testId="supplier-dispute-proof-after" /> : null}
    </section>
  );
}

interface DisputeBlockProps {
  request: SupplierServiceRequest;
  dispute: SupplierServiceDispute;
  suspended: boolean;
  withEvidence: boolean;
  withAi: boolean;
}

function DisputeBlock({ request, dispute, suspended, withEvidence, withAi }: DisputeBlockProps) {
  const { t, i18n } = useTranslation();
  const reply = useReplySupplierDispute(request.id);
  const addPhoto = useAddSupplierDisputePhoto(request.id);
  const review = useRequestSupplierDisputeReview(request.id);
  const now = useNow();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const trimmed = text.trim();

  const state = KNOWN_STATES.has(dispute.status) ? dispute.status : 'AwaitingDecision';
  const reason = KNOWN_REASONS.has(dispute.reason) ? dispute.reason : 'other';
  const opener = KNOWN_OPENERS.has(dispute.openedBy) ? dispute.openedBy : 'customer';
  const client = request.clientName?.trim() || t('supplier.requests.facts.clientUnknown');
  const late = Date.parse(dispute.replyDueAt) <= now;
  const sameDay = romeDateOf(dispute.replyDueAt) === todayInRome(new Date(now));
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const clock = formatRomeDateTime(dispute.replyDueAt, i18n.language, { hour: '2-digit', minute: '2-digit' });
  const yours = photosOf(dispute.photos, 'supplier');
  const theirs = photosOf(dispute.photos, 'payer');
  const upload = usePhotoUpload((file) => addPhoto.mutateAsync(file), DISPUTE_PHOTO_MAX - yours.length);
  const mayAddPhotos = withEvidence && dispute.canAddPhotos === true && OPEN_STATES.has(state) && yours.length < DISPUTE_PHOTO_MAX;
  const redo = dispute.supplierOffer === 'redo';
  const redoAnswer = redo && (dispute.redoAnswer === 'accepted' || dispute.redoAnswer === 'declined') ? dispute.redoAnswer : null;
  const currency = dispute.currency ?? request.price?.currency;
  const canReview = !suspended && dispute.canRequestHumanReview === true;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setTried(true);
    if (!trimmed || reply.isPending) return;
    reply.mutate({ text: trimmed }, { onSuccess: () => setText('') });
  };

  const redoNow = () => {
    if (reply.isPending) return;
    reply.mutate(trimmed ? { text: trimmed, offer: 'redo' } : { offer: 'redo' }, { onSuccess: () => setText('') });
  };

  return (
    <PlainSection title={t(`${T}.title.${opener}`)} data-testid="supplier-dispute" data-state={state}>
      <div className="space-y-4">
        <StatusPill tone={state === 'AwaitingSupplier' ? 'warning' : OPEN_STATES.has(state) ? 'info' : 'neutral'} icon={state === 'AwaitingSupplier' ? Wrench : CircleCheck} data-testid="supplier-dispute-state">
          {t(`${T}.status.${state}`)}
        </StatusPill>

        {dispute.canReply ? (
          <p className="break-words font-medium" data-testid="supplier-dispute-deadline">
            {late ? t(`${T}.deadlineLate`) : sameDay ? t(`${T}.deadlineToday`, { time: clock }) : t(`${T}.deadline`, { when: when(dispute.replyDueAt) })}
          </p>
        ) : null}

        <div className="space-y-2">
          {dispute.customerText ? (
            <div className="space-y-1" data-testid="supplier-dispute-text">
              <p className="text-sm font-semibold text-foreground/70">{t(`${T}.said`, { name: client })}</p>
              <blockquote className="whitespace-pre-line break-words border-l-2 pl-3">{dispute.customerText}</blockquote>
            </div>
          ) : null}
          {dispute.noShow ? (
            <p className="break-words text-sm sm:text-base">{t(`${T}.noShow`)}</p>
          ) : (
            <p className="break-words text-sm sm:text-base">
              <span className="font-semibold">{t(`${T}.reasonLabel`)}</span> {t(`${T}.reason.${reason}`)}
            </p>
          )}
          {withEvidence && dispute.ask ? (
            <p className="break-words text-sm sm:text-base" data-testid="supplier-dispute-ask">
              <span className="font-semibold">{t(`${T}.askLabel`)}</span> {t(`serviceDispute.askText.${dispute.ask}`)}
            </p>
          ) : null}
          {withEvidence ? <DisputePhotoGallery photos={theirs} title={t(`${T}.clientPhotos`)} request={request} testId="supplier-dispute-client-photos" /> : null}
        </div>

        <YourProof request={request} />

        {dispute.reply || redo ? (
          <div className="space-y-1" data-testid="supplier-dispute-reply">
            <p className="text-sm font-semibold text-foreground/70">
              {t(`${T}.yourReply`)}
              {dispute.repliedAt ? ` · ${t(`${T}.repliedAt`, { when: when(dispute.repliedAt) })}` : ''}
            </p>
            {dispute.reply ? <p className="whitespace-pre-line break-words">{dispute.reply}</p> : null}
            {redo ? (
              <p className="flex items-start gap-2 font-medium" data-testid="supplier-dispute-redo">
                <Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t(`${T}.redoSent`)}</span>
              </p>
            ) : null}
            {redoAnswer ? (
              <p className="break-words font-medium" data-testid="supplier-dispute-redo-answer" data-answer={redoAnswer}>
                {t(redoAnswer === 'accepted' ? 'serviceDispute.redo.supplierAccepted' : 'serviceDispute.redo.supplierDeclined')}
              </p>
            ) : null}
          </div>
        ) : null}

        {withEvidence ? <DisputePhotoGallery photos={yours} title={t(`${T}.yourPhotos`)} request={request} testId="supplier-dispute-your-photos" /> : null}

        {dispute.canReply ? (
          <form onSubmit={submit} className="space-y-4" noValidate data-testid="supplier-dispute-form">
            {withEvidence ? (
              <div className="space-y-2" data-testid="supplier-dispute-quick">
                <p className="font-semibold">{t(`${T}.quick.title`)}</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button type="button" className="min-h-11" loading={reply.isPending && reply.variables?.offer === 'redo'} disabled={suspended || reply.isPending} onClick={redoNow} data-testid="supplier-dispute-redo-send">
                    <Wrench aria-hidden="true" />
                    {t(`${T}.quick.redo`)}
                  </Button>
                  {mayAddPhotos ? (
                    <PhotoPickButton label={t(`${T}.addPhoto`)} disabled={suspended || upload.uploading} loading={upload.uploading} onFiles={(files) => void upload.pick(files)} testId="supplier-dispute-photo" />
                  ) : null}
                </div>
                <p className="text-sm text-foreground/70">{t(`${T}.quick.hint`)}</p>
                <PhotoFailures failures={upload.failures} testId="supplier-dispute-photo-failures" />
              </div>
            ) : null}
            <Field
              label={t(`${T}.replyLabel`)}
              hint={t(`${T}.replyHint`)}
              counter={`${text.length}/${DISPUTE_REPLY_MAX_LENGTH}`}
              error={tried && !trimmed ? t(`${T}.replyRequired`) : undefined}
            >
              <Textarea
                value={text}
                maxLength={DISPUTE_REPLY_MAX_LENGTH}
                rows={4}
                placeholder={t(`${T}.replyPlaceholder`)}
                disabled={suspended}
                onChange={(event) => setText(event.target.value)}
                data-testid="supplier-dispute-reply-text"
              />
            </Field>
            <MoneyLine dispute={dispute} currency={currency} request={request} />
            <Button type="submit" loading={reply.isPending && reply.variables?.offer !== 'redo'} disabled={suspended || reply.isPending} className="min-h-11 w-full sm:w-auto" data-testid="supplier-dispute-send">
              {t(`${T}.send`)}
            </Button>
            {suspended ? <p className="text-sm text-foreground/70">{t('supplier.requests.suspendedHint')}</p> : null}
          </form>
        ) : (
          <>
            {mayAddPhotos ? (
              <div className="space-y-1">
                <PhotoPickButton label={t(`${T}.addPhoto`)} disabled={suspended || upload.uploading} loading={upload.uploading} onFiles={(files) => void upload.pick(files)} testId="supplier-dispute-photo" />
                {dispute.ai?.appliesAt ? <p className="text-sm text-foreground/70" data-testid="dispute-photos-after-ai">{t('serviceDispute.photos.afterAi')}</p> : null}
                <PhotoFailures failures={upload.failures} testId="supplier-dispute-photo-failures" />
              </div>
            ) : null}
            {withAi && dispute.ai ? (
              <DisputeAiDecision
                ai={dispute.ai}
                perspective="supplier"
                money={(cents) => formatMoney(cents, i18n.language, currency)}
                canRequestReview={canReview}
                busy={review.isPending}
                onRequestReview={() => review.mutate()}
              />
            ) : canReview ? (
              <DisputeReviewRequest busy={review.isPending} onRequestReview={() => review.mutate()} />
            ) : null}
            <MoneyLine dispute={dispute} currency={currency} request={request} />
          </>
        )}
      </div>
    </PlainSection>
  );
}
