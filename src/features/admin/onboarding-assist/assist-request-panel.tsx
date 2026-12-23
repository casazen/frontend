import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAssistRequestDetail } from '@/queries/use-admin-onboarding-assist';
import type { AdminAssistRequest, AssistUpdateStatus } from '@/types/onboarding.types';
import { CopyId } from '../components/copy-id';
import { assistActions, assistStatusView, type AssistAction } from '../lib/assist-request-status';
import { assistRequestTitle } from '../lib/assist-request-title';
import { AssistChecklist } from './assist-checklist';

const NOTE_MAX_LENGTH = 500;

const named = (name: string | null | undefined, id: ReactNode) => (name ? <>{name}<span className="block">{id}</span></> : id);

interface AssistRequestPanelProps {
  request: AdminAssistRequest;
  onUpdate: (id: string, status: AssistUpdateStatus, note?: string) => Promise<unknown>;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/**
 * A request of the staff queue, opened (E20/F03/US02/T01): its identifiers, the checklist of what support needs for each property of it, and from there the controlled opening
 * of the credentials, the note and the actions, each confirmed. It reads the request again (`GET /admin/onboarding/assist-requests/{id}`) and decides from that answer, not
 * from the row, whether the request is still open: somebody may have closed it, and the host may have reopened it, since the queue was read. A read that failed is said with a
 * retry, never shown as an empty checklist, and a 404 is «not found» whatever the cache still holds of an older read.
 */
export function AssistRequestPanel({ request, onUpdate, onPrevious, onNext, onClose, onCloseAutoFocus }: AssistRequestPanelProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const ids = useId();
  const detail = useAssistRequestDetail(request.id);
  const [note, setNote] = useState('');
  const [action, setAction] = useState<AssistAction | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const notFound = detail.isError && getHttpStatus(detail.error) === 404;
  const failed = detail.isError && (!detail.data || notFound);
  const stale = detail.isError && !failed;
  const shown = detail.data?.request ?? request;
  const view = assistStatusView(shown.status);
  const actions = notFound ? [] : assistActions(shown.status);
  const title = assistRequestTitle(shown, t);
  const requested = Number.isNaN(new Date(shown.requestedAt).getTime()) ? '' : t('onboardingPlan.assist.row.requested', {
    date: formatRomeDateTime(shown.requestedAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
  });

  async function confirm() {
    if (!action || busy) return;
    setError(null);
    setBusy(true);
    try {
      await onUpdate(shown.id, action.status, note.trim() || undefined);
      setNote('');
    } catch (failure) {
      setError(failure);
    }
    setBusy(false);
    setAction(null);
  }

  let checklist: ReactNode;
  if (detail.isLoading) {
    checklist = (
      <div role="status" aria-busy="true" className="space-y-2" data-testid="assist-detail-loading">
        <span className="sr-only">{t('onboardingPlan.assist.detail.loading')}</span>
        <Skeleton className="h-24 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
        <Skeleton className="h-24 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
      </div>
    );
  } else if (failed || !detail.data) {
    checklist = notFound ? (
      <ErrorState testId="assist-detail-error" title={t('onboardingPlan.assist.detail.notFound')} />
    ) : (
      <ErrorState testId="assist-detail-error" title={t('onboardingPlan.assist.detail.loadError')} error={detail.error} onRetry={() => void detail.refetch()} showSupport />
    );
  } else {
    checklist = (
      <AssistChecklist request={detail.data.request} checklist={detail.data.checklist}>
        <p className="text-[13px] text-muted-foreground">{t('onboardingPlan.assist.askTheUser')}</p>
        {shown.part === 'octorateConnection' && shown.propertyId ? (
          <Link className="inline-flex min-h-11 items-center text-[13px] text-primary-text underline" to={`/app/admin/property-preparation?propertyId=${encodeURIComponent(shown.propertyId)}`}>
            {t('activationStaff.openPreparation')}
          </Link>
        ) : null}
      </AssistChecklist>
    );
  }

  const body = (
    <div className="space-y-4">
      {stale ? <p role="alert" className="text-sm text-danger-foreground" data-testid="assist-detail-stale">{t('onboardingPlan.assist.detail.stale')}</p> : null}
      <PanelSection title={t('onboardingPlan.assist.ids.title')} testId="assist-detail-ids">
        <PanelFacts
          items={[
            [t('onboardingPlan.assist.ids.request'), <CopyId key="request" id={shown.id} label={t('onboardingPlan.assist.ids.request')} />],
            [t('onboardingPlan.assist.ids.org'), named(shown.orgName, <CopyId key="org" id={shown.orgId} label={t('onboardingPlan.assist.ids.org')} />)],
            ...(shown.draftEntityId
              ? [[
                  shown.draftWizardType ? t('onboardingPlan.assist.ids.draftOf', { type: shown.draftWizardType }) : t('onboardingPlan.assist.ids.draft'),
                  <CopyId key="draft" id={shown.draftEntityId} label={t('onboardingPlan.assist.ids.draft')} />,
                ] as const]
              : []),
            [t('onboardingPlan.assist.ids.assigned'), shown.assignedToUserId ? named(shown.assignedToName, <CopyId key="assigned" id={shown.assignedToUserId} label={t('onboardingPlan.assist.ids.assigned')} />) : '—'],
          ]}
        />
      </PanelSection>
      {checklist}
      {actions.length > 0 ? (
        <PanelSection title={<label htmlFor={`${ids}-note`}>{t('onboardingPlan.assist.note.label')}</label>}>
          <Textarea
            id={`${ids}-note`}
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            disabled={busy}
            aria-invalid={error !== null || undefined}
            aria-describedby={`${ids}-hint${error !== null ? ` ${ids}-error` : ''}`}
            onChange={(event) => setNote(event.target.value)}
            data-testid="assist-note"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <p id={`${ids}-hint`}>{t('onboardingPlan.assist.note.hint')}</p>
            <p data-testid="assist-note-counter">{t('onboardingPlan.assist.note.counter', { count: note.length, max: NOTE_MAX_LENGTH })}</p>
          </div>
          {error !== null ? (
            <p id={`${ids}-error`} role="alert" className="text-sm text-danger-foreground" data-testid="assist-note-error">
              {getProblemMessage(error, t) ?? t('onboardingPlan.assist.note.error')}
            </p>
          ) : null}
        </PanelSection>
      ) : null}
    </div>
  );

  const footer = actions.length > 0 ? actions.map((candidate) => (
    <Button
      key={candidate.key}
      type="button"
      variant={candidate.key === 'take' ? 'ink' : candidate.key === 'cancel' ? 'danger-outline' : 'outline'}
      className={candidate.key === 'cancel' ? 'md:mr-auto' : undefined}
      disabled={busy}
      onClick={() => setAction(candidate)}
      data-testid={`assist-${candidate.key}`}
    >
      {t(`onboardingPlan.assist.actions.${candidate.key}.label`)}
    </Button>
  )) : null;

  const confirmation = action ? (
    <ConfirmationDialog
      open
      onOpenChange={(open) => !open && !busy && setAction(null)}
      title={t(`onboardingPlan.assist.actions.${action.key}.title`)}
      description={t(`onboardingPlan.assist.actions.${action.key}.description`)}
      confirmLabel={t(`onboardingPlan.assist.actions.${action.key}.confirm`)}
      cancelLabel={t('onboardingPlan.assist.dialogCancel')}
      variant={action.key === 'cancel' ? 'destructive' : 'ink'}
      isLoading={busy}
      onConfirm={confirm}
    >
      {note.trim() ? <p className="whitespace-pre-line rounded-md bg-muted p-3 text-sm [overflow-wrap:anywhere]" data-testid="assist-confirm-note">{t('onboardingPlan.assist.row.note')} {note.trim()}</p> : null}
    </ConfirmationDialog>
  ) : null;

  const description = [requested, shown.hostNote ? `${t('onboardingPlan.assist.row.hostNote')} ${shown.hostNote}` : ''].filter(Boolean).join(' · ');
  const status = <StatusPill tone={view.tone} icon={view.Icon} data-testid="assist-detail-status" data-state={view.key}>{t(`onboardingPlan.assist.status.${view.key}`)}</StatusPill>;
  const onOpenChange = (open: boolean) => { if (!open && !busy) onClose(); };

  if (!flags.staffConsole) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-h-[90dvh] sm:max-w-2xl sm:overflow-y-auto" onCloseAutoFocus={onCloseAutoFocus} data-testid="assist-detail-dialog">
          <DialogHeader>
            <DialogTitle className="break-words leading-snug">{title}</DialogTitle>
            <div>{status}</div>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {body}
          {footer ? <DialogFooter className="gap-2 sm:space-x-0">{footer}</DialogFooter> : null}
          {confirmation}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <ListPanel
      open
      onOpenChange={onOpenChange}
      eyebrow={t('onboardingPlan.assist.detail.eyebrow')}
      title={title}
      description={description}
      status={status}
      nav
      onPrevious={busy ? undefined : onPrevious}
      onNext={busy ? undefined : onNext}
      footer={footer}
      onCloseAutoFocus={onCloseAutoFocus}
      testId="assist-detail-dialog"
    >
      {body}
      {confirmation}
    </ListPanel>
  );
}
