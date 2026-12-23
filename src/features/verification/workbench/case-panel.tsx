import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Clock, ImagePlus, KeyRound, Loader2, Mail, ShieldCheck, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { AccessCodeDelivery, NewPhotoRequested, PendingVerification, VerificationCase } from '@/types/verification.types';
import { useRequestNewPhoto, useVerificationCase } from '@/queries/verification';
import { queueReasonOf } from '@/components/verification/verification-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { isFeatureEnabled } from '@/config/feature-flags';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { EvidenceImage } from './evidence-image';
import { DecisionDialog } from './decision-dialog';
import { AddEvidenceDialog } from './add-evidence-dialog';
import { AccessCodeDialog, CopyButton } from './access-code-dialog';
import { GuestMessageAction } from './guest-message-dialog';
import { ReopenAction } from './reopen-dialog';
import {
  channelLabelKey,
  DATE_FIELDS,
  defaultComparison,
  DOCUMENT_FIELDS,
  evidenceLabelKey,
  evidenceSourceKey,
  isFace,
  showDate,
} from './workbench-model';

const OPERATOR_CHECKS = ['face', 'document', 'data'] as const;
const FACE_SIDE = 'face';
const COMPARISON_SIDES = [FACE_SIDE, 'document'] as const;
type OperatorCheck = (typeof OPERATOR_CHECKS)[number];

function NewPhotoDialog({ result, onClose }: { result: NewPhotoRequested | null; onClose: () => void }) {
  const { t } = useTranslation();
  const channels = result?.channels ?? [];
  return (
    <Dialog open={!!result} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-lg" data-testid="new-photo-dialog">
        <DialogHeader>
          <DialogTitle>{t('verification.workbench.newPhoto.title')}</DialogTitle>
          <DialogDescription>{t('verification.workbench.newPhoto.description')}</DialogDescription>
        </DialogHeader>
        {channels.length > 0 ? (
          <p className="text-sm">
            {t('verification.workbench.newPhoto.sentBy', { channels: channels.map((channel) => t(channelLabelKey(channel))).join(', ') })}
          </p>
        ) : (
          <Alert variant="warning" icon={AlertCircle} title={t('verification.workbench.newPhoto.noChannel')} />
        )}
        {result?.link ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('verification.workbench.newPhoto.link')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-md bg-muted px-3 py-2 text-xs" data-testid="new-photo-link">{result.link}</code>
              <CopyButton value={result.link} />
            </div>
            <p className="text-xs text-muted-foreground">{t('verification.workbench.newPhoto.linkHint')}</p>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" onClick={onClose}>{t('verification.workbench.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PhotoComparison({ item, onAdd }: { item: VerificationCase; onAdd: () => void }) {
  const { t, i18n } = useTranslation();
  const initial = useMemo(() => defaultComparison(item.evidence), [item.evidence]);
  const [picked, setPicked] = useState<{ face?: string; document?: string }>({});
  const stillThere = (id: string | undefined) => (id && item.evidence.some((e) => e.id === id) ? id : undefined);
  const face = stillThere(picked.face) ?? initial.face;
  const document = stillThere(picked.document) ?? initial.document;

  const faceItem = item.evidence.find((e) => e.id === face);
  const documentItem = item.evidence.find((e) => e.id === document);
  const slot = (side: (typeof COMPARISON_SIDES)[number], chosen: typeof faceItem) => (
    <figure key={side} className="min-w-0 space-y-1.5" data-testid={`workbench-compare-${side}`}>
      {chosen ? (
        <EvidenceImage bookingId={item.bookingId} item={chosen} className="aspect-[3/4] max-h-[340px] w-full" />
      ) : (
        <div className="flex aspect-[3/4] max-h-[340px] w-full items-center justify-center rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
          {t('verification.workbench.photos.missing')}
        </div>
      )}
      <figcaption className="text-sm font-medium">{t(`verification.workbench.photos.${side}`)}</figcaption>
    </figure>
  );

  return (
    <section aria-labelledby="workbench-photos" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="workbench-photos" className="text-sm font-semibold">{t('verification.workbench.photos.title')}</h3>
        <Button type="button" variant="outline" size="sm" onClick={onAdd} data-testid="workbench-add-photo">
          <ImagePlus aria-hidden="true" className="size-4" />
          {t('verification.workbench.photos.add')}
        </Button>
      </div>
      {item.evidence.length === 0 ? (
        <Alert variant="info" icon={AlertCircle} title={t('verification.workbench.photos.none')}>
          {t('verification.workbench.photos.noneHint')}
        </Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {COMPARISON_SIDES.map((side) => slot(side, side === FACE_SIDE ? faceItem : documentItem))}
          </div>
          <ul className="flex gap-2 overflow-x-auto pb-1" aria-label={t('verification.workbench.photos.all')}>
            {item.evidence.map((evidence) => {
              const selected = evidence.id === face || evidence.id === document;
              const label = t(evidenceLabelKey(evidence.kind));
              return (
                <li key={evidence.id} className="w-24 shrink-0">
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={t('verification.workbench.photos.compare', { label })}
                    onClick={() => setPicked((previous) => (isFace(evidence) ? { ...previous, face: evidence.id } : { ...previous, document: evidence.id }))}
                    className={cn(
                      'block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected ? 'ring-2 ring-primary' : '',
                    )}
                  >
                    <EvidenceImage bookingId={item.bookingId} item={evidence} className="aspect-square w-full" fit="cover" />
                  </button>
                  <p className="mt-1 truncate text-xs font-medium">{label}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t(evidenceSourceKey(evidence.source))} · {formatRomeDateTime(evidence.createdAt, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">{t('verification.workbench.photos.retention')}</p>
        </>
      )}
    </section>
  );
}

function CheckInData({ item }: { item: VerificationCase }) {
  const { t, i18n } = useTranslation();
  const filled = DOCUMENT_FIELDS.filter((field) => item.prefill[field]);
  return (
    <section aria-labelledby="workbench-data" className="space-y-2">
      <h3 id="workbench-data" className="text-sm font-semibold">{t('verification.workbench.data.title')}</h3>
      {filled.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('verification.workbench.data.none')}</p>
      ) : (
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          {filled.map((field) => (
            <div key={field} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t(`verification.workbench.document.${field}`)}</dt>
              <dd className="truncate font-medium">
                {DATE_FIELDS.includes(field) ? showDate(item.prefill[field], i18n.language) : item.prefill[field]}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function CasePanel({ bookingId, queued, onFinished }: { bookingId: string; queued?: PendingVerification; onFinished?: () => void }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const workbenchCase = useVerificationCase(bookingId);
  const requestPhoto = useRequestNewPhoto();
  const [checks, setChecks] = useState<Record<OperatorCheck, boolean>>({ face: false, document: false, data: false });
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null);
  const [adding, setAdding] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [delivery, setDelivery] = useState<AccessCodeDelivery | null>(null);
  const [photoRequest, setPhotoRequest] = useState<NewPhotoRequested | null>(null);

  if (workbenchCase.isLoading) {
    return (
      <p className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('verification.workbench.loadingCase')}
      </p>
    );
  }
  if (workbenchCase.isError || !workbenchCase.data) {
    return (
      <Alert
        variant="danger"
        icon={AlertCircle}
        title={t('verification.workbench.caseFailed')}
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void workbenchCase.refetch()}>
            {t('verification.queue.retry')}
          </Button>
        }
      />
    );
  }

  const item = workbenchCase.data;
  const awaiting = queued?.stage === 'awaiting_guest';
  const approved = item.outcome === 'accept';
  const rejected = item.outcome === 'reject';
  const open = item.canDecide && !approved && !rejected;
  const allChecked = OPERATOR_CHECKS.every((check) => checks[check]);
  const busy = requestPhoto.isPending;
  const reason = queued ? queueReasonOf(queued) : null;
  const whatsApp = isFeatureEnabled(flags, 'whatsAppHub');

  const askPhoto = async () => {
    try {
      const result = await requestPhoto.mutateAsync(bookingId);
      setPhotoRequest(result ?? { channels: [] });
    } catch {
      setPhotoRequest(null);
    }
  };

  return (
    <article className="space-y-6" data-testid="verification-case" data-guide="identity" aria-labelledby="workbench-case-title">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="workbench-case-title" className="text-lg font-semibold">{item.guestName}</h2>
          {approved ? (
            <Badge variant="success">{t('verification.workbench.status.approved')}</Badge>
          ) : rejected ? (
            <Badge variant="destructive">{t('verification.workbench.status.rejected')}</Badge>
          ) : awaiting ? (
            <Badge variant="warning">{t('verification.workbench.status.awaitingGuest')}</Badge>
          ) : (
            <Badge variant="secondary">{t('verification.workbench.status.toReview')}</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t('verification.workbench.stay', {
            property: item.propertyName,
            arrival: showDate(item.checkInDate, i18n.language),
            departure: showDate(item.checkOutDate, i18n.language),
          })}
        </p>
        {reason ? (
          <p className="text-sm">
            <span className="text-muted-foreground">{t('verification.workbench.why')} </span>
            {t(`verification.filter.reasons.${reason}`)}
          </p>
        ) : null}
        {awaiting && queued?.photoRequestedAt ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="awaiting-since">
            <Clock aria-hidden="true" className="size-4" />
            {t('verification.workbench.awaitingSince', { date: formatRomeDateTime(queued.photoRequestedAt, i18n.language) })}
          </p>
        ) : null}
      </header>

      {approved ? (
        <Alert
          variant="success"
          icon={CheckCircle2}
          title={t('verification.workbench.approvedTitle')}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => setCodeOpen(true)} data-testid="workbench-open-code">
              <KeyRound aria-hidden="true" className="size-4" />
              {t('verification.workbench.code.open')}
            </Button>
          }
        >
          {t('verification.workbench.approvedHint')}
        </Alert>
      ) : rejected ? (
        <Alert
          variant="danger"
          icon={XCircle}
          title={t('verification.workbench.rejectedTitle')}
          action={item.canDecide ? <ReopenAction bookingId={bookingId} guestName={item.guestName} /> : undefined}
        >
          {item.canDecide ? t('verification.workbench.rejectedHint') : null}
        </Alert>
      ) : !item.canDecide ? (
        <Alert variant="warning" icon={AlertCircle} title={t('verification.workbench.closedTitle')}>
          {t('verification.workbench.closedHint')}
        </Alert>
      ) : null}

      {awaiting && open ? (
        <Alert variant="info" icon={Mail} title={t('verification.workbench.awaitingTitle')}>
          {t('verification.workbench.awaitingHint')}
        </Alert>
      ) : null}

      {open ? <PhotoComparison item={item} onAdd={() => setAdding(true)} /> : null}
      <CheckInData item={item} />

      {open ? (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">{t('verification.workbench.checks.title')}</legend>
            {OPERATOR_CHECKS.map((check) => (
              <label key={check} className="flex min-h-9 items-start gap-3 text-sm">
                <Checkbox
                  checked={checks[check]}
                  onCheckedChange={(value) => setChecks((previous) => ({ ...previous, [check]: value === true }))}
                  data-testid={`workbench-check-${check}`}
                />
                <span>{t(`verification.workbench.checks.${check}`)}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-4">
            <Button type="button" variant="outline" disabled={busy} loading={requestPhoto.isPending} onClick={() => void askPhoto()} data-testid="workbench-request-photo">
              {awaiting ? t('verification.workbench.newPhoto.again') : t('verification.action.request_photo')}
            </Button>
            <GuestMessageAction bookingId={bookingId} guestName={item.guestName} propertyName={item.propertyName} busy={busy} />
            <Button type="button" variant="danger-outline" disabled={busy} onClick={() => setDeciding('reject')} data-testid="workbench-reject">
              {t('verification.workbench.reject.open')}
            </Button>
            <Button
              type="button"
              disabled={busy || !allChecked}
              aria-describedby={allChecked ? undefined : 'workbench-approve-hint'}
              onClick={() => setDeciding('approve')}
              data-testid="workbench-approve"
            >
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t('verification.workbench.approve.open')}
            </Button>
          </div>
          {!allChecked ? (
            <p id="workbench-approve-hint" className="text-xs text-muted-foreground">{t('verification.workbench.checks.hint')}</p>
          ) : null}
        </>
      ) : null}

      {deciding ? (
        <DecisionDialog
          key={`${bookingId}-${deciding}`}
          bookingId={bookingId}
          guestName={item.guestName}
          approve={deciding === 'approve'}
          prefill={item.prefill}
          methods={item.methods}
          photoCount={item.evidence.length}
          open
          onOpenChange={(next) => (next ? undefined : setDeciding(null))}
          onDecided={(result) => {
            setDeciding(null);
            if (result.outcome === 'accept') {
              setDelivery(result.accessCode ?? null);
              setCodeOpen(true);
            } else {
              onFinished?.();
            }
          }}
        />
      ) : null}

      <AddEvidenceDialog bookingId={bookingId} whatsApp={whatsApp} open={adding} onOpenChange={setAdding} />

      {codeOpen ? (
        <AccessCodeDialog
          bookingId={bookingId}
          guestName={item.guestName}
          open
          delivery={delivery}
          onOpenChange={(next) => {
            if (next) return;
            setCodeOpen(false);
            onFinished?.();
          }}
        />
      ) : null}

      <NewPhotoDialog result={photoRequest} onClose={() => setPhotoRequest(null)} />
    </article>
  );
}
