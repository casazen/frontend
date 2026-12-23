import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle, CheckCircle2, Clock, KeyRound, Loader2, Lock, Mail, MessageSquare, MoreHorizontal, RefreshCw, ScanFace, TriangleAlert, XCircle,
} from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { AccessCodeDelivery, NewPhotoRequested, PendingVerification, VerificationCase } from '@/types/verification.types';
import { useRequestNewPhoto, useVerificationCase } from '@/queries/verification';
import { checkKey, queueReasonOf, resultKey, resultTone } from '@/components/verification/verification-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { isFeatureEnabled } from '@/config/feature-flags';
import { formatRomeDateTime, formatStayDate, todayInRome } from '@/lib/stay-dates';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { DecisionDialog } from './decision-dialog';
import { AddEvidenceDialog } from './add-evidence-dialog';
import { AccessCodeDialog, CopyButton } from './access-code-dialog';
import { CaseComparison } from './case-comparison';
import { readsAsEntered } from './case-comparison-model';
import { CasePhotos } from './case-photos';
import { GuestMessageDialog } from './guest-message-dialog';
import { ReopenAction } from './reopen-dialog';
import { channelLabelKey, isDocument, isExpired, isFace, showStay, workbenchPathOf } from './workbench-model';

const OPERATOR_CHECKS = ['face', 'document', 'data'] as const;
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

function WhyHere({ item, queued, today }: { item: VerificationCase; queued?: PendingVerification; today: string }) {
  const { t, i18n } = useTranslation();
  const attention = (queued?.reasons ?? []).filter((reason) => resultTone(reason.result) === 'attention');
  const chips: { key: string; tone: StatusTone; text: string }[] = attention.map((reason) => ({
    key: `${reason.check}:${reason.result}`,
    tone: 'warning',
    text: reason.check === 'similarity' ? t(`verification.workbench.similarity.${reason.result === 'between_thresholds' ? 'uncertain' : 'different'}`) : t('verification.workbench.reason', {
      check: t(checkKey(reason.check), { code: reason.check }),
      result: t(resultKey(reason.result), { code: reason.result }),
    }),
  }));
  if (queued && chips.length === 0) chips.push({ key: 'reason', tone: 'warning', text: t(`verification.filter.reasons.${queueReasonOf(queued)}`) });
  const { expiryDate } = item.prefill;
  const expiry = expiryDate ? formatStayDate(expiryDate.slice(0, 10), i18n.language, { month: '2-digit', year: 'numeric' }) : '';
  if (expiry && !isExpired(item.prefill, today) && item.comparison?.expired !== true) chips.push({ key: 'valid', tone: 'success', text: t('verification.workbench.validUntil', { date: expiry }) });
  if (readsAsEntered(item)) chips.push({ key: 'equal', tone: 'success', text: t('verification.workbench.readsAsEntered') });
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-[var(--stone-25)] px-3 py-2.5 text-[0.8125rem] max-md:border-warning-border max-md:bg-warning-soft" data-testid="workbench-why">
      <span className="font-semibold">{t('verification.workbench.why')}</span>
      {chips.map((chip) => <StatusPill key={chip.key} tone={chip.tone}>{chip.text}</StatusPill>)}
    </div>
  );
}

function uploadedText(item: VerificationCase, t: TFunction, language: string): string | null {
  const sent = item.evidence.filter((photo) => !photo.source || photo.source === 'checkin');
  const latest = sent.map((photo) => photo.createdAt).sort().at(-1);
  if (!latest) return null;
  const what = sent.some(isFace) ? (sent.some(isDocument) ? 'both' : 'selfie') : 'document';
  const day = todayInRome(new Date(latest)) === todayInRome() ? t('verification.workbench.uploaded.today') : formatRomeDateTime(latest, language, { day: 'numeric', month: 'short' });
  return t(`verification.workbench.uploaded.${what}`, { day, time: formatRomeDateTime(latest, language, { hour: '2-digit', minute: '2-digit' }) });
}

interface CasePanelProps {
  bookingId: string;
  queued?: PendingVerification;
  onFinished?: () => void;
  onApproved?: (delivery: AccessCodeDelivery | null) => void;
  inPanel?: boolean;
  arrival?: { text: string; blocked: boolean };
}

export function CasePanel({ bookingId, queued, onFinished, onApproved, inPanel = false, arrival }: CasePanelProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const workbenchCase = useVerificationCase(bookingId);
  const requestPhoto = useRequestNewPhoto();
  const [checks, setChecks] = useState<Record<OperatorCheck, boolean>>({ face: false, document: false, data: false });
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null);
  const [adding, setAdding] = useState(false);
  const [writing, setWriting] = useState(false);
  const phone = useMediaQuery(PHONE_QUERY);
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
  const today = todayInRome();
  const uploaded = uploadedText(item, t, i18n.language);
  const whatsApp = isFeatureEnabled(flags, 'whatsAppHub');

  const photoLabel = awaiting ? t('verification.workbench.newPhoto.again') : t('verification.workbench.newPhoto.ask');
  const askPhoto = async () => {
    try {
      const result = await requestPhoto.mutateAsync(bookingId);
      setPhotoRequest(result ?? { channels: [] });
    } catch {
      setPhotoRequest(null);
    }
  };

  return (
    <article className="space-y-4" data-testid="verification-case" data-guide="identity" aria-labelledby="workbench-case-title">
      <header className={cn('space-y-1.5', inPanel && '-mx-4 border-b px-4 pb-4 sm:-mx-6 sm:px-6')}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="workbench-case-title" className="text-xl font-semibold">{item.guestName}</h2>
          {approved ? (
            <StatusPill tone="success" icon={CheckCircle2}>{t('verification.workbench.status.approved')}</StatusPill>
          ) : rejected ? (
            <StatusPill tone="danger" icon={XCircle}>{t('verification.workbench.status.rejected')}</StatusPill>
          ) : awaiting ? (
            <StatusPill tone="warning" icon={Clock}>{t('verification.workbench.status.awaitingGuest')}</StatusPill>
          ) : (
            <StatusPill tone="warning" icon={TriangleAlert}>{t('verification.workbench.status.toReview')}</StatusPill>
          )}
          {arrival && open ? (
            <>
              <StatusPill tone={arrival.blocked ? 'danger' : 'info'} icon={arrival.blocked ? Lock : undefined} className="max-md:hidden">{arrival.text}</StatusPill>
              <p className={cn('flex w-full items-center gap-1.5 text-[0.8125rem] font-semibold md:hidden', arrival.blocked && 'text-danger-foreground')}>
                {arrival.blocked ? <Lock aria-hidden="true" className="size-3.5 shrink-0" /> : null}
                {[arrival.text, arrival.blocked ? t('verification.workbench.arrivalBlocked') : null].filter(Boolean).join(' · ')}
              </p>
            </>
          ) : null}
        </div>
        <p className="text-[0.8125rem] text-muted-foreground">
          {[
            item.propertyName,
            showStay(item.checkInDate, item.checkOutDate, i18n.language),
            t('verification.workbench.head'),
            uploaded,
          ].filter(Boolean).join(' · ')}
        </p>
        {awaiting && queued?.photoRequestedAt ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="awaiting-since">
            <Clock aria-hidden="true" className="size-4" />
            {t('verification.workbench.awaitingSince', { date: formatRomeDateTime(queued.photoRequestedAt, i18n.language) })}
          </p>
        ) : null}
      </header>

      {open ? <WhyHere item={item} queued={queued} today={today} /> : null}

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

      {open ? <CasePhotos item={item} onAdd={() => setAdding(true)} /> : null}
      <CaseComparison item={item} today={today} />

      {open ? (
        <>
          <fieldset className="rounded-lg border px-3.5 pb-3 pt-1 max-md:pt-3">
            <legend className="px-1 text-sm font-semibold max-md:float-left max-md:mb-1 max-md:w-full max-md:px-0 max-md:text-base">{t('verification.workbench.checks.title')}</legend>
            {OPERATOR_CHECKS.map((check) => (
              <label key={check} className="flex min-h-9 items-center gap-3 text-sm max-md:min-h-12 max-md:clear-both">
                <Checkbox
                  checked={checks[check]}
                  onCheckedChange={(value) => setChecks((previous) => ({ ...previous, [check]: value === true }))}
                  data-testid={`workbench-check-${check}`}
                />
                <span>{t(`verification.workbench.checks.${check}`)}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex items-start gap-3 rounded-lg border border-dashed border-[var(--stone-400)] p-3 text-[0.8125rem] max-md:border-solid max-md:border-info-border max-md:bg-info-soft max-md:text-info-foreground">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted max-md:size-5 max-md:bg-transparent"><KeyRound aria-hidden="true" className="size-4" /></span>
            <div>
              <p className="text-sm font-semibold">{t('verification.workbench.afterApproval.title')}</p>
              <p className="text-foreground/75 max-md:text-inherit">{t('verification.workbench.afterApproval.text')}</p>
            </div>
          </div>

          <footer className={cn('space-y-2 border-t bg-card py-3', inPanel && 'sticky bottom-0 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6')}>
            <div className="flex flex-wrap gap-2">
              {phone ? null : (
                <>
                  <Button type="button" variant="outline" disabled={busy} loading={requestPhoto.isPending} onClick={() => void askPhoto()} data-testid="workbench-request-photo">
                    {photoLabel}
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setWriting(true)} data-testid="workbench-message-guest">
                    <MessageSquare aria-hidden="true" className="size-4" />
                    {t('verification.workbench.message.open')}
                  </Button>
                </>
              )}
              <Button type="button" variant="danger-outline" className="ms-auto max-md:ms-0 max-md:flex-1" disabled={busy} onClick={() => setDeciding('reject')} data-testid="workbench-reject">
                {t('verification.workbench.reject.open')}
              </Button>
              <Button
                type="button"
                variant="ink"
                className="max-md:flex-1"
                disabled={busy || !allChecked}
                aria-describedby={allChecked ? undefined : 'workbench-approve-hint'}
                onClick={() => setDeciding('approve')}
                data-testid="workbench-approve"
              >
                {t('verification.workbench.approve.open')}
              </Button>
              {phone ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="icon" aria-label={t('stayJourney.panel.moreActions')} data-testid="workbench-more">
                      <MoreHorizontal aria-hidden="true" className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuItem className="min-h-11" disabled={busy} onSelect={() => void askPhoto()} data-testid="workbench-request-photo">
                      <RefreshCw aria-hidden="true" className="size-4" />{photoLabel}
                    </DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" disabled={busy} onSelect={() => setWriting(true)} data-testid="workbench-message-guest">
                      <MessageSquare aria-hidden="true" className="size-4" />{t('verification.workbench.message.open')}
                    </DropdownMenuItem>
                    {inPanel ? (
                      <DropdownMenuItem asChild className="min-h-11">
                        <Link to={workbenchPathOf(bookingId)}><ScanFace aria-hidden="true" className="size-4" />{t('verification.workbench.openWorkbench')}</Link>
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
            {!allChecked ? (
              <p id="workbench-approve-hint" className="text-xs text-muted-foreground">{t('verification.workbench.checks.hint')}</p>
            ) : null}
          </footer>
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
            if (result.outcome === 'accept' && onApproved) {
              onApproved(result.accessCode ?? null);
            } else if (result.outcome === 'accept') {
              setDelivery(result.accessCode ?? null);
              setCodeOpen(true);
            } else {
              onFinished?.();
            }
          }}
        />
      ) : null}

      <GuestMessageDialog bookingId={bookingId} guestName={item.guestName} propertyName={item.propertyName} open={writing} onOpenChange={setWriting} />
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
