import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { REJECTION_REASON_MAX_LENGTH } from '@/features/approvals/lib/approval-model';
import { cn } from '@/lib/utils';

export const REJECT_OPTION = 'reject';

interface RejectReasonProps {
  /** The words of the no that was pressed. */
  label: string;
  busy: boolean;
  onBack: () => void;
  onReject: (reason: string | undefined) => void;
  className?: string;
}

/** After a no: what was wrong, for who wants to say it. CasaZen learns from it. */
export function RejectReason({ label, busy, onBack, onReject, className }: RejectReasonProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy) onReject(reason.trim() || undefined);
  }

  return (
    <form onSubmit={submit} className={cn('space-y-3 border-t border-(--stone-100) pt-4', className)} data-testid="agent-reject-reason">
      <Field label={t('agents.question.rejectReason')} optional hint={t('agents.question.rejectReasonHint', { max: REJECTION_REASON_MAX_LENGTH })}>
        <Textarea autoFocus rows={3} maxLength={REJECTION_REASON_MAX_LENGTH} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2 max-md:*:flex-1">
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onBack}>{t('agents.question.goBack')}</Button>
        <Button type="submit" variant="danger-outline" className="min-h-11 whitespace-normal" loading={busy} data-testid="agent-reject-send">{label}</Button>
      </div>
    </form>
  );
}
