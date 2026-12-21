import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { SupplierFiscalDocument } from '@/api/fiscal-delegation.api';
import type { PlatformDraft, PlatformDraftView } from '@/api/platform-issuance.api';
import { supplierInvoicesApi, type SupplierDraft, type SupplierPreview } from '@/api/supplier-invoices.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Spinner } from '@/components/ui/spinner';
import { Stepper } from '@/components/ui/stepper';
import { DraftLines } from '@/features/admin/components/platform-draft-lines';
import { DraftRecipient } from '@/features/admin/components/platform-draft-recipient';
import { DraftReview } from '@/features/admin/components/platform-draft-review';
import { draftValues, fieldsFor } from '@/features/admin/components/platform-draft-values';
import { getProblemCode, getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { delegationKey, supplierDocumentsKey } from '@/queries/use-fiscal-delegation';
import { workspaceSdiKey } from '@/queries/use-workspace-sdi';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';

export interface SupplierDraftTarget {
  correction?: SupplierFiscalDocument;
  credit?: SupplierFiscalDocument;
}

interface Props {
  target: SupplierDraftTarget;
  issuer: string;
  regime: 'RF01' | 'RF19';
  onClose: () => void;
  onIssued: () => void;
}

function initialValues({ target, regime }: Props, source?: SupplierDraft): PlatformDraft {
  const flat = regime === 'RF19';
  return {
    id: target.correction?.id ?? crypto.randomUUID(),
    creditForId: target.credit?.id ?? source?.creditForId ?? null,
    date: target.correction && source ? source.date : todayInRome(),
    recipient: source?.recipient ?? {
      name: '', vat: '', fiscalCode: '', street: '', civic: '', postal: '', city: '', province: '', country: 'IT', code: '', pec: '',
    },
    lines: source?.lines ?? [{ description: '', quantity: 1, unitPrice: 0, vatRate: flat ? 0 : 22, nature: flat ? 'N2.2' : '' }],
    stamp: 0, taxReviewNote: '', reconciled: false, version: '', orgId: '',
  };
}

export function SupplierDraftDialog(props: Props) {
  useWizardOpenFlag();
  const { t } = useTranslation();
  const { target, onClose } = props;
  const layout = useFeatureFlags().flags.supplierPortalLayout;
  const id = target.correction?.id ?? target.credit?.id;
  const [discard, setDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const source = useQuery({
    queryKey: [...supplierDocumentsKey, 'source', id],
    queryFn: () => supplierInvoicesApi.draft(id!),
    enabled: !!id, retry: false, gcTime: 0, staleTime: Infinity,
  });
  const title = t(target.credit ? 'supplierInvoices.credit' : target.correction ? 'supplierInvoices.correct' : 'admin.draft.new');
  const close = (open: boolean) => { if (!open && !busy) setDiscard(true); };
  const body = <>
    {id && !source.data ? <div className="px-5 pb-5">
      {source.isError ? <Alert variant="danger" action={
        <Button onClick={() => void source.refetch()}>{t('admin.draft.retry')}</Button>
      }>{t('admin.draft.loadError')}</Alert> : <Spinner />}
    </div> : <Editor {...props} source={source.data} setBusy={setBusy} />}
    <ConfirmationDialog open={discard} onOpenChange={setDiscard} title={t('admin.draft.discardTitle')}
      description={t('admin.draft.discardHint')} confirmLabel={t('admin.draft.discard')} cancelLabel={t('admin.draft.keep')} onConfirm={onClose} />
  </>;
  // Board 66b: in the new portal the invoice is written in a side panel, with the list of the documents still in sight.
  if (layout) return (
    <Sheet open onOpenChange={close}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-3xl [overflow-wrap:anywhere]" data-testid="supplier-draft-panel">
        <SheetHeader className="p-5 pr-14">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{props.issuer} · {props.regime}</SheetDescription>
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  );
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent sheetOnPhone={false} className="max-h-[94dvh] w-full max-w-3xl gap-0 overflow-y-auto p-0 [overflow-wrap:anywhere]">
        <DialogHeader className="p-5 pr-14">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{props.issuer} · {props.regime}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

function Editor(props: Props & { source?: SupplierDraft; setBusy: (busy: boolean) => void }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { target, issuer, regime, onIssued, setBusy } = props;
  const [draft, setDraft] = useState(() => initialValues(props, props.source));
  const [lines, setLines] = useState(() => draft.lines.map(row => {
    const values = fieldsFor(row);
    return row.unitPrice ? values : { ...values, unitPrice: '' };
  }));
  const [preview, setPreview] = useState<SupplierPreview>();
  const [step, setStep] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  const { parsed, invalid } = draftValues(lines);
  const buyer = draft.recipient;
  const errors: string[] = [];
  if (!buyer.name.trim()) errors.push('buyer_incomplete');
  if (buyer.country === 'IT' && !buyer.fiscalCode.trim() && !buyer.vat.trim()) errors.push('buyer_fiscal_code');
  if (!buyer.street.trim() || !buyer.city.trim() || !buyer.postal.trim() || !buyer.country.trim()) errors.push('buyer_address');
  if (buyer.code && !/^[A-Z0-9]{7}$/.test(buyer.code)) errors.push('recipient_code');
  if (buyer.pec && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer.pec)) errors.push('recipient_pec');
  const customerInvalid = errors.length > 0;
  if (!draft.date || draft.date > todayInRome()) errors.push('date_invalid');
  if (parsed.some(line => line.vatRate === 0 && !line.nature)) errors.push('vat_nature');
  const invalidLines = invalid || errors.length > 0 || lines.some(line => !line.description.trim());
  const canIssue = !!(preview?.xml && preview.previewHash && confirmed && step === 2);
  const view: PlatformDraftView = {
    draft: { ...draft, lines: parsed, stamp: preview?.stamp ?? 0 }, kind: draft.creditForId ? 'credit' : 'manual',
    currency: 'EUR', requiresReconciliation: false, origin: null, taxReviewReason: null, orgName: issuer,
    fiscalNumber: target.correction?.number ?? null, expectedTotal: target.credit ? target.credit.amountCents / 100 : null,
    net: preview?.net ?? 0, vat: preview?.vat ?? 0, total: preview?.total ?? 0,
    previewXml: preview?.xml ?? null, previewHash: preview?.previewHash ?? null,
    errors: [], canIssue: !!preview, sandbox: !!preview?.sandbox,
  };

  function move(next: number) {
    setStep(next);
    setConfirmed(false);
    setShowErrors(false);
    if (next !== 2) setPreview(undefined);
    requestAnimationFrame(() => { if (fields.current) { fields.current.scrollTop = 0; fields.current.focus(); } });
  }
  const action = useMutation({
    retry: false, gcTime: 0,
    mutationFn: async (operation: 'preview' | 'issue') => {
      const { id, creditForId, date, recipient } = draft;
      const body = { id, creditForId, date, recipient, lines: parsed };
      if (operation === 'preview') return supplierInvoicesApi.preview(body);
      if (!canIssue || !preview) throw new Error();
      await supplierInvoicesApi.issue(body, preview.previewHash);
    },
    onMutate: () => setBusy(true),
    onSuccess: (result, operation) => {
      if (operation === 'preview') {
        setPreview(result);
        move(2);
      } else {
        toast.success(t(preview?.sandbox ? 'admin.draft.testQueued' : 'admin.draft.liveQueued'));
        onIssued();
      }
    },
    onSettled: (_, error, operation) => {
      setBusy(false);
      if (operation !== 'issue' && !error) return;
      void client.invalidateQueries({ queryKey: supplierDocumentsKey });
      void client.invalidateQueries({ queryKey: delegationKey(true) });
      void client.invalidateQueries({ queryKey: workspaceSdiKey(true) });
    },
  });
  function next() {
    if (action.isPending) return;
    if ((step === 0 && customerInvalid) || (step === 1 && invalidLines)) { setShowErrors(true); return; }
    if (step === 0) move(1);
    else if (step === 1) action.mutate('preview');
    else if (canIssue) action.mutate('issue');
  }
  const code = isAxiosError(action.error) ? getProblemCode(action.error.response?.data) : undefined;
  const fallback = () => {
    if (code === 'sdi_quota_exhausted') return t('supplierInvoices.exhausted');
    if (code === 'sdi_unavailable' || code === 'fiscal_addon_required') return t('supplierInvoices.complete');
    if (code === 'verify_vat_or_stamp') return t('admin.draft.errors.stamp_invalid');
    if (code === 'verify_fiscal_data') return t('admin.draft.errors.xml_invalid');
    if (code === 'invoice_conflict' || code === 'preview_expired' || (step === 2 && isTransientRequestError(action.error))) {
      return t('admin.draft.changed');
    }
    const message = getProblemMessage(action.error, t) ?? t('supplierInvoices.failure');
    return code ? t('admin.draft.errors.' + code, { defaultValue: message }) : message;
  };
  return (
    <>
      <Stepper className="px-5 pb-4" current={step} steps={['customer', 'items', 'preview'].map(id => ({ id, label: t('admin.draft.' + id) }))} />
      <div tabIndex={-1} ref={fields} className="max-h-[53dvh] min-w-0 overflow-y-auto border-y bg-muted/30 p-4 focus-visible:outline-ring sm:p-5">
        <fieldset className="min-w-0 space-y-4" disabled={action.isPending}>
          {step === 0 && <DraftRecipient draft={draft} onChange={setDraft} errors={showErrors ? errors : []} requiresReconciliation={false} />}
          {step === 1 && target.correction && <Alert>{t('supplierInvoices.sameTotal')}</Alert>}
          {step === 1 && <DraftLines view={view} lines={lines} errors={showErrors ? errors : []} checkNumbers={showErrors}
            issuerRegime={regime} onChange={(updated, rows) => { setDraft(updated); setLines(rows); }} />}
          {step === 2 && <DraftReview view={view} supplierIssuer={issuer} confirmed={confirmed} onConfirm={setConfirmed} onEdit={move} />}
        </fieldset>
      </div>
      {(action.isError || (showErrors && (step === 0 ? customerInvalid : invalidLines))) &&
        <Alert variant="danger">{action.error ? fallback() : t(step === 1 ? 'admin.draft.errors.lines_invalid' : 'admin.draft.invalid')}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        {step > 0 && <Button variant="outline" disabled={action.isPending} onClick={() => { action.reset(); move(step - 1); }}>{t('admin.draft.back')}</Button>}
        <Button className="ml-auto h-auto min-h-11 whitespace-normal" loading={action.isPending} disabled={step === 2 && (!canIssue || !!action.error)} onClick={next}>
          {t(step === 0 ? 'admin.draft.continue' : step === 1 ? 'admin.draft.preview' : preview?.sandbox ? 'admin.draft.simulate' : 'admin.draft.issue')}
        </Button>
      </div>
    </>
  );
}
