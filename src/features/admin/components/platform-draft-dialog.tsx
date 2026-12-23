import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, FlaskConical, Send, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformIssuanceApi, type PlatformDraft, type PlatformDraftView } from '@/api/platform-issuance.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { getHttpStatus, getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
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

const modal = 'max-h-[94dvh] w-full max-w-2xl gap-0 overflow-y-auto p-0 [overflow-wrap:anywhere] max-md:h-dvh max-md:content-start max-md:max-h-none max-md:max-w-none max-md:rounded-none max-md:border-0 '
  + '[&>button:last-child]:right-5.5 [&>button:last-child]:top-4.5 [&>button:last-child]:grid [&>button:last-child]:size-9 [&>button:last-child]:place-items-center [&>button:last-child]:rounded-md [&>button:last-child]:border [&>button:last-child]:border-input [&>button:last-child]:opacity-100 max-md:[&>button:last-child]:right-4 pointer-coarse:[&>button:last-child]:size-11';
const button = 'max-md:min-h-12';
const eyebrow = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

function DraftSteps({ steps, current, onSelect }: { steps: { id: string; label: string }[]; current: number; onSelect?: (step: number) => void }) {
  const { t } = useTranslation();
  const pill = 'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold';
  return (
    <ol aria-label={t('ui.stepper.label')} className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      {steps.map(({ id, label }, index) => (
        <li key={id} className="flex items-center gap-2" aria-current={index === current ? 'step' : undefined}>
          {index > 0 && <span aria-hidden="true" className="text-muted-foreground">›</span>}
          {index < current ? (
            <button type="button" disabled={!onSelect} onClick={() => onSelect?.(index)}
              className={cn(pill, 'border-success-border bg-success-soft hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11')}>
              <Check className="size-3.5" aria-hidden="true" />{label}<span className="sr-only"> ({t('ui.stepper.done')})</span>
            </button>
          ) : (
            <span className={cn(pill, index === current ? 'border-(--ink-700) bg-(--ink-700) text-white' : 'border-input bg-card text-muted-foreground')}>{index + 1} · {label}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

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
        <DialogHeader className="border-b p-5.5 pr-14 text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('admin.draft.start')}</DialogDescription>
        </DialogHeader>
        <div className="p-5.5">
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

  const stepTitle = `${t('admin.draft.stepTitle', { step: step + 1 })} · ${steps[step].label}`;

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

  // A document ready to be issued has just been saved by the check: there is nothing left to write.
  function keepSaved() {
    toast.success(t('admin.draft.saved'));
    onClose();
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
        <div className="shrink-0 space-y-2.5 border-b bg-card px-5.5 py-4.5 max-md:px-4">
          <DialogHeader className="space-y-2.5 text-left">
            <p className={cn(eyebrow, 'flex min-h-9 items-center pr-12 max-md:text-[17px] max-md:normal-case max-md:tracking-normal max-md:text-foreground')}>
              {title}<span className="max-md:hidden">&nbsp;· {t('admin.draft.stepOf', { step: step + 1, total: steps.length })}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-xl leading-snug max-md:w-full max-md:text-base">{t(view.kind === 'credit' ? 'admin.draft.credit' : 'admin.draft.invoice')} · {view.orgName}</DialogTitle>
              <span className="rounded-full border border-info-border bg-info-soft px-2.5 py-0.5 text-xs font-semibold text-info-foreground md:hidden">{t('admin.draft.stepTitle', { step: step + 1 })} · {steps[step].label}</span>
              <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                sandbox ? 'border-info-border bg-info-soft text-info-foreground' : 'border-warning-border bg-warning-soft text-warning-foreground')}>
                {sandbox ? <FlaskConical className="size-3.5" aria-hidden="true" /> : <TriangleAlert className="size-3.5" aria-hidden="true" />}
                {t(sandbox ? 'admin.draft.test' : 'admin.draft.live')}
              </span>
            </div>
            <DialogDescription className={view.origin || view.fiscalNumber ? undefined : 'sr-only'}>{[view.origin, view.fiscalNumber].filter(Boolean).join(' · ') || t('admin.draft.start')}</DialogDescription>
          </DialogHeader>
          <div className="max-md:hidden"><DraftSteps steps={steps} current={step} onSelect={cannotSubmit ? undefined : move} /></div>
        </div>
        <div ref={fields} tabIndex={-1} role="region" aria-label={steps[step].label}
          className="min-h-36 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-surface-2 px-5.5 py-4.5 focus-visible:outline-ring focus-visible:-outline-offset-2 max-md:px-4">
          <fieldset disabled={cannotSubmit} className="min-w-0 space-y-4">
            {step === 0 && (
              <PanelSection title={stepTitle}>
                <Field label={t('admin.billing.workspace')}>
                  <Input value={view.orgName} readOnly tabIndex={-1} />
                </Field>
                {canReselect && <Button type="button" size="sm" variant="outline" onClick={() => requestExit('change')}>{t('admin.draft.changeWorkspace')}</Button>}
                <DraftRecipient flat draft={draft} requiresReconciliation={view.requiresReconciliation} errors={showErrors ? view.errors : []} onChange={edit} />
              </PanelSection>
            )}
            {step === 1 && (
              <PanelSection title={stepTitle}>
                <DraftLines view={view} lines={lines} errors={showErrors ? [...view.errors, ...(!draft.date ? ['date_invalid'] : [])] : []} checkNumbers={showErrors} onChange={edit} />
              </PanelSection>
            )}
            {last && <DraftReview view={view} confirmed={confirmed} onConfirm={setConfirmed} onEdit={move} />}
          </fieldset>
        </div>
        <div className="shrink-0 space-y-3 border-t bg-surface-2 px-5.5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] max-md:px-4">
          {write.isError && <Alert variant="danger">{blocked ? t('admin.draft.changed') : getProblemMessage(write.error, t) ?? t('admin.draft.invalid')}</Alert>}
          {needsCheck && step === 1 && <p className="text-sm text-foreground/70">{t('admin.draft.errors.duplicate_check')}</p>}
          <div className="flex items-center gap-2">
            {step > 0 && !blocked ? (
              <Button type="button" size="sm" variant="outline" className={button} disabled={busy} onClick={() => move(step - 1)}>
                <ChevronLeft aria-hidden="true" className="size-4" /><span className="max-sm:sr-only">{t('admin.draft.back')}</span>
              </Button>
            ) : <Button type="button" size="sm" variant="outline" className={button} disabled={busy} onClick={() => requestExit('close')}>{t(blocked ? 'shared.close' : 'common.cancel')}</Button>}
            {!blocked && !last && (
              <>
                {!needsCheck && <Button type="button" size="sm" variant="outline" className={cn(button, 'ms-auto')} disabled={busy}
                  loading={busy && write.variables === 'save'} onClick={() => run('save')}>{t('admin.draft.save')}</Button>}
                <Button type="button" size="sm" variant="ink" className={cn(button, needsCheck && 'ms-auto', 'max-md:flex-1')} disabled={busy} loading={busy && write.variables !== 'save'}
                  onClick={() => step === 0 ? move(1) : run(needsCheck ? 'preview' : 'review')}>
                  {t(step === 0 ? 'admin.draft.continue' : needsCheck ? 'admin.draft.preview' : 'admin.draft.verify')}
                </Button>
              </>
            )}
            {last && !blocked && (canIssue ? (
              <>
                <Button type="button" size="sm" variant="outline" className={button} disabled={busy} onClick={keepSaved}>{t('admin.draft.save')}</Button>
                <Button type="button" size="sm" variant={sandbox ? 'ink' : 'default'} className={cn(button, 'ms-auto max-md:flex-1')} disabled={busy || !confirmed} loading={busy} onClick={() => run('issue')}>
                  {busy ? null : sandbox ? <FlaskConical className="size-4" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}{t(sandbox ? 'admin.draft.simulate' : 'admin.draft.issue')}
                </Button>
              </>
            ) : <Button type="button" size="sm" variant="outline" className={cn(button, 'ms-auto')} onClick={() => requestExit('close')}>{t(saved ? 'admin.draft.closeSaved' : 'shared.close')}</Button>)}
          </div>
        </div>
        <ConfirmationDialog open={!!exit} title={t('admin.draft.discardTitle')} description={t('admin.draft.discardHint')}
          confirmLabel={t('admin.draft.discard')} cancelLabel={t('admin.draft.keep')} variant="danger-outline"
          onOpenChange={(open) => { if (!open) setExit(undefined); }}
          onConfirm={() => exit === 'change' ? onReselect?.() : onClose()} />
      </DialogContent>
    </Dialog>
  );
}
