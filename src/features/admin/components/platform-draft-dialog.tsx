import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, Send } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformIssuanceApi, type PlatformDraft, type PlatformDraftView } from '@/api/platform-issuance.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Stepper } from '@/components/ui/stepper';
import { getHttpStatus, getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import { DraftLines } from './platform-draft-lines';
import { DraftRecipient } from './platform-draft-recipient';
import { DraftReview } from './platform-draft-review';
import { draftValues, fieldsFor } from './platform-draft-values';
import { DraftWorkspaces } from './platform-draft-workspaces';

interface Props {
  invoiceId?: string;
  creditForId?: string;
  orgId?: string;
  onClose: () => void;
}

const modal = 'max-h-[94dvh] w-full max-w-3xl gap-0 overflow-y-auto p-0 [overflow-wrap:anywhere]';
const button = 'h-auto min-h-11 whitespace-normal px-3 text-center leading-tight';

export function PlatformDraftDialog({ invoiceId, creditForId, orgId, onClose }: Props) {
  useWizardOpenFlag();
  const { t } = useTranslation();
  const [workspace, setWorkspace] = useState(orgId);
  const target = invoiceId ? { id: invoiceId } : creditForId ? { creditForId } : { orgId: workspace };
  const enabled = !!(invoiceId || creditForId || workspace);
  const query = useQuery({
    queryKey: ['platform-issuance', 'draft', target],
    queryFn: () => PlatformIssuanceApi.draft(target),
    enabled, gcTime: 0, staleTime: Infinity, retry: false,
  });
  const title = t(creditForId ? 'admin.draft.credit' : invoiceId ? 'admin.draft.prepare' : 'admin.draft.new');
  const onReselect = !invoiceId && !creditForId && !orgId ? () => setWorkspace(undefined) : undefined;

  if (query.data) return <DraftEditor initial={query.data} title={title} onClose={onClose} onReselect={onReselect} />;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent sheetOnPhone={false} className={modal}>
        <DialogHeader className="p-5 pr-14">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('admin.draft.start')}</DialogDescription>
        </DialogHeader>
        <div className="px-5 pb-5">
          {!enabled ? <DraftWorkspaces onSelect={setWorkspace} /> : query.isError ? (
            <Alert variant="danger" action={
              <>
                <Button variant="outline" type="button" onClick={() => void query.refetch()}>{t('admin.draft.retry')}</Button>
                {onReselect && <Button variant="outline" type="button" onClick={onReselect}>{t('admin.draft.changeWorkspace')}</Button>}
              </>
            }>
              {getProblemMessage(query.error, t) ?? t('admin.draft.loadError')}
            </Alert>
          ) : <Spinner />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface EditorProps {
  initial: PlatformDraftView;
  title: string;
  onClose: () => void;
  onReselect?: () => void;
}

type Action = 'preview' | 'review' | 'save' | 'issue';

function DraftEditor({ initial, title, onClose, onReselect }: EditorProps) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [view, setView] = useState(initial);
  const { draft, sandbox, previewHash } = view;
  const [lines, setLines] = useState(() => initial.draft.lines.map(fieldsFor));
  const [dirty, setDirty] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [step, setStep] = useState(0);
  const [exit, setExit] = useState<'close' | 'change'>();
  const [showErrors, setShowErrors] = useState(false);
  const [saved, setSaved] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  const needsCheck = view.requiresReconciliation && !draft.reconciled;
  const canIssue = step === 2 && saved && !dirty && !!previewHash && !!view.previewXml && view.canIssue && !view.errors.length;
  const steps = ['customer', 'items', 'preview'].map((id) => ({ id, label: t('admin.draft.' + id) }));

  function move(next: number) {
    setStep(next);
    setConfirmed(false);
    requestAnimationFrame(() => {
      if (!fields.current) return;
      fields.current.scrollTop = 0;
      fields.current.focus();
    });
  }

  const write = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (action: Action) => {
      if (action === 'issue') {
        if (!canIssue || !confirmed || !previewHash) throw new Error();
        await PlatformIssuanceApi.issue({ id: draft.id, version: draft.version, previewHash, confirm: true });
        return;
      }
      const payload = { ...draft, lines: draftValues(lines).parsed };
      return action === 'preview' ? PlatformIssuanceApi.preview(payload) : PlatformIssuanceApi.save(payload);
    },
    onSuccess: (updated, action) => {
      if (action === 'issue' || action === 'save') {
        toast.success(t(action === 'save' ? 'admin.draft.saved' : sandbox ? 'admin.draft.testQueued' : 'admin.draft.liveQueued'));
        onClose();
      } else if (updated) {
        setView(updated);
        setLines(updated.draft.lines.map(fieldsFor));
        setSaved(action === 'review');
        setDirty(action === 'preview' && dirty);
        setShowErrors(true);
        move(2);
      }
    },
    onError: () => setConfirmed(false),
    onSettled: (_, __, action) => {
      if (action === 'preview') return;
      for (const key of [['admin', 'platform-invoices'], ['admin', 'overview'], ['admin', 'workspaces'], ['platform-fiscal'], ['platform-issuance', 'settings']]) {
        void client.invalidateQueries({ queryKey: key });
      }
    },
  });
  const busy = write.isPending;
  const blocked = getHttpStatus(write.error) === 409 || (write.variables !== 'preview' && isTransientRequestError(write.error));
  const cannotSubmit = busy || blocked;
  const last = step === 2;
  const canReselect = onReselect && !saved;

  function edit(changed: PlatformDraft, values = lines) {
    setView({ ...view, draft: changed });
    setLines(values);
    setShowErrors(false);
    setDirty(true);
    setConfirmed(false);
    write.reset();
  }

  function run(action: Action) {
    if (cannotSubmit) return;
    const values = draftValues(lines);
    if (action !== 'issue' && (!draft.date || (action === 'save' ? values.unreadable : values.invalid))) {
      move(1);
      setShowErrors(true);
      requestAnimationFrame(() => fields.current?.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus());
      return;
    }
    write.mutate(action);
  }

  function requestExit(which: 'close' | 'change') {
    if (busy) return;
    if (dirty) setExit(which);
    else if (which === 'change') onReselect?.();
    else onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) requestExit('close'); }}>
      <DialogContent sheetOnPhone={false} className={modal + ' flex flex-col'}>
        <div className="shrink-0 space-y-4 border-b bg-card px-4 py-4 sm:px-6">
          <DialogHeader className="pr-10">
            <DialogTitle className="flex flex-wrap items-center gap-2 leading-snug">
              {view.kind === 'credit' ? t('admin.draft.credit') : title}
              <span className="rounded-full bg-muted px-2 py-1 text-xs text-foreground">{t(sandbox ? 'admin.draft.test' : 'admin.draft.live')}</span>
            </DialogTitle>
            <DialogDescription>{[view.orgName, view.origin, view.fiscalNumber].filter(Boolean).join(' · ')}</DialogDescription>
          </DialogHeader>
          <Stepper steps={steps} current={step} onStepSelect={cannotSubmit ? undefined : move} />
        </div>
        <div ref={fields} tabIndex={-1} role="region" aria-label={steps[step].label}
          className="min-h-36 min-w-0 overflow-y-auto overscroll-contain px-4 py-5 focus-visible:outline-ring focus-visible:-outline-offset-2 sm:px-6">
          <fieldset disabled={cannotSubmit} className="min-w-0 space-y-5">
            {step === 0 && (
              <>
                {canReselect && <Button type="button" variant="outline" onClick={() => requestExit('change')}>{t('admin.draft.changeWorkspace')}</Button>}
                <DraftRecipient draft={draft} requiresReconciliation={view.requiresReconciliation} errors={showErrors ? view.errors : []} onChange={edit} />
              </>
            )}
            {step === 1 && <DraftLines view={view} lines={lines} errors={showErrors ? [...view.errors, ...(!draft.date ? ['date_invalid'] : [])] : []} checkNumbers={showErrors} onChange={edit} />}
            {last && <DraftReview view={view} confirmed={confirmed} onConfirm={setConfirmed} onEdit={move} />}
          </fieldset>
        </div>
        <div className="shrink-0 space-y-3 border-t bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {write.isError && <Alert variant="danger">{blocked ? t('admin.draft.changed') : getProblemMessage(write.error, t) ?? t('admin.draft.invalid')}</Alert>}
          {needsCheck && step === 1 && <p className="text-sm text-foreground/70">{t('admin.draft.errors.duplicate_check')}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {step > 0 && !blocked ? (
              <Button type="button" variant="outline" className={button} disabled={busy} onClick={() => move(step - 1)}>
                <ArrowLeft aria-hidden="true" className="size-4" /><span className="max-sm:sr-only">{t('admin.draft.back')}</span>
              </Button>
            ) : <Button type="button" variant="outline" className={button} disabled={busy} onClick={() => requestExit('close')}>{t(blocked ? 'shared.close' : 'common.cancel')}</Button>}
            {!blocked && !last && (
              <>
                {!needsCheck && <Button type="button" variant="ghost" className={button + ' sm:ml-auto'} disabled={busy}
                  loading={busy && write.variables === 'save'} onClick={() => run('save')}>{t('admin.draft.save')}</Button>}
                <Button type="button" className={button} disabled={busy} loading={busy && write.variables !== 'save'}
                  onClick={() => step === 0 ? move(1) : run(needsCheck ? 'preview' : 'review')}>
                  {t(step === 0 ? 'admin.draft.continue' : needsCheck ? 'admin.draft.preview' : 'admin.draft.verify')}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </>
            )}
            {last && !blocked && (canIssue ? (
              <Button type="button" className={button} disabled={busy || !confirmed} loading={busy} onClick={() => run('issue')}>
                <Send className="size-4" aria-hidden="true" />{t(sandbox ? 'admin.draft.simulate' : 'admin.draft.issue')}
              </Button>
            ) : <Button type="button" className={button} onClick={() => requestExit('close')}>{t(saved ? 'admin.draft.closeSaved' : 'shared.close')}</Button>)}
          </div>
        </div>
        <ConfirmationDialog open={!!exit} title={t('admin.draft.discardTitle')} description={t('admin.draft.discardHint')}
          confirmLabel={t('admin.draft.discard')} cancelLabel={t('admin.draft.keep')} variant="destructive"
          onOpenChange={(open) => { if (!open) setExit(undefined); }}
          onConfirm={() => exit === 'change' ? onReselect?.() : onClose()} />
      </DialogContent>
    </Dialog>
  );
}
