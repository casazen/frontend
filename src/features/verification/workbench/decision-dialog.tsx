import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Camera } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/alert';
import type { IdentityVerificationMethod, VerificationDocument, WorkbenchDecision } from '@/types/verification.types';
import { useWorkbenchDecision } from '@/queries/verification';
import { todayInRome, parseStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import {
  cleanDocument,
  DATE_FIELDS,
  DOCUMENT_FIELDS,
  isExpired,
  MANUAL_METHODS,
  missingDocumentFields,
  NOTE_MAX_LENGTH,
  NOTE_MIN_LENGTH,
  REQUIRED_DOCUMENT_FIELDS,
  type DocumentField,
} from './workbench-model';

function initialDocument(prefill: VerificationDocument): VerificationDocument {
  const document: VerificationDocument = {};
  for (const field of DOCUMENT_FIELDS) {
    const value = prefill[field];
    if (value) document[field] = DATE_FIELDS.includes(field) ? parseStayDate(value) : value;
  }
  return document;
}

export function DecisionDialog({
  bookingId,
  guestName,
  approve,
  prefill,
  methods,
  photoCount,
  open,
  onOpenChange,
  onDecided,
}: {
  bookingId: string;
  guestName: string;
  approve: boolean;
  prefill: VerificationDocument;
  methods: readonly IdentityVerificationMethod[];
  photoCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecided: (result: WorkbenchDecision) => void;
}) {
  const { t } = useTranslation();
  const decide = useWorkbenchDecision();
  const offered = MANUAL_METHODS.filter((method) => methods.includes(method));
  const [method, setMethod] = useState<IdentityVerificationMethod>(offered[0] ?? 'online_review');
  const [document, setDocument] = useState<VerificationDocument>(() => initialDocument(prefill));
  const [note, setNote] = useState('');
  const [sendCode, setSendCode] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const missing = approve ? missingDocumentFields(document) : [];
  const noteTooShort = note.trim().length < NOTE_MIN_LENGTH;
  const expired = approve && isExpired(document, todayInRome());
  const prefix = approve ? 'approve' : 'reject';

  const setField = (field: DocumentField, value: string) => setDocument((previous) => ({ ...previous, [field]: value }));

  const requestOpen = (next: boolean) => {
    if (!next && decide.isPending) return;
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (missing.length > 0 || noteTooShort) return;
    try {
      const result = await decide.mutateAsync({
        bookingId,
        data: {
          approve,
          method,
          note: note.trim(),
          document: approve ? cleanDocument(document) : null,
          sendAccessCode: approve && sendCode,
        },
      });
      onDecided(result);
    } catch {
      // The mutation tells why; the operator keeps what they typed.
    }
  };

  return (
    <Dialog open={open} onOpenChange={requestOpen}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto" data-testid={`decision-dialog-${prefix}`}>
        <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{t(`verification.workbench.${prefix}.title`, { name: guestName })}</DialogTitle>
            <DialogDescription>{t(`verification.workbench.${prefix}.description`)}</DialogDescription>
          </DialogHeader>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t('verification.workbench.method.label')}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {offered.map((value) => (
                <label
                  key={value}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm',
                    method === value ? 'border-primary bg-primary/5' : 'border-border/70',
                  )}
                >
                  <input
                    type="radio"
                    name="verification-method"
                    value={value}
                    checked={method === value}
                    onChange={() => setMethod(value)}
                    className="mt-0.5 size-4 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="block font-medium">{t(`verification.workbench.method.${value}`)}</span>
                    <span className="block text-xs text-muted-foreground">{t(`verification.workbench.method.${value}Hint`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {approve ? (
            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-medium">{t('verification.workbench.document.title')}</legend>
              <p className="text-xs text-muted-foreground">{t('verification.workbench.document.hint')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {DOCUMENT_FIELDS.map((field) => {
                  const id = `verification-document-${field}`;
                  const required = REQUIRED_DOCUMENT_FIELDS.includes(field);
                  const invalid = submitted && missing.includes(field);
                  return (
                    <div key={field} className="min-w-0 space-y-1.5">
                      <Label htmlFor={id}>
                        {t(`verification.workbench.document.${field}`)}
                        {required ? <span aria-hidden="true"> *</span> : null}
                      </Label>
                      <Input
                        id={id}
                        type={DATE_FIELDS.includes(field) ? 'date' : 'text'}
                        value={document[field] ?? ''}
                        maxLength={field === 'documentType' || field === 'documentNumber' ? 60 : 100}
                        required={required}
                        aria-invalid={invalid || undefined}
                        aria-describedby={invalid ? `${id}-error` : undefined}
                        onChange={(event) => setField(field, event.target.value)}
                      />
                      {invalid ? (
                        <p id={`${id}-error`} className="text-xs text-destructive">{t('verification.workbench.document.required')}</p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {expired ? (
                <Alert variant="warning" icon={AlertTriangle} title={t('verification.workbench.document.expired')} data-testid="document-expired" />
              ) : null}
            </fieldset>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="verification-decision-note">{t(`verification.workbench.${prefix}.note`)}</Label>
            <Textarea
              id="verification-decision-note"
              value={note}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              aria-invalid={(submitted && noteTooShort) || undefined}
              aria-describedby="verification-decision-note-hint"
              onChange={(event) => setNote(event.target.value)}
            />
            <p id="verification-decision-note-hint" className={cn('text-xs', submitted && noteTooShort ? 'text-destructive' : 'text-muted-foreground')}>
              {submitted && noteTooShort ? t('verification.workbench.noteRequired') : t(`verification.workbench.${prefix}.noteHint`)}
            </p>
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Camera aria-hidden="true" className="size-4" />
            {t('verification.workbench.photosInRegister', { count: photoCount })}
          </p>

          {approve ? (
            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={sendCode} onCheckedChange={(checked) => setSendCode(checked === true)} aria-describedby="verification-send-code-hint" />
              <span>
                <span className="block font-medium">{t('verification.workbench.approve.sendCode')}</span>
                <span id="verification-send-code-hint" className="block text-xs text-muted-foreground">{t('verification.workbench.approve.sendCodeHint')}</span>
              </span>
            </label>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={decide.isPending} onClick={() => requestOpen(false)}>
              {t('verification.workbench.cancel')}
            </Button>
            <Button type="submit" variant={approve ? 'default' : 'danger-outline'} loading={decide.isPending} data-testid="decision-submit">
              {t(`verification.workbench.${prefix}.submit`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
