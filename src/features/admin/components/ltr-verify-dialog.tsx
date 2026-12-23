import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { todayInRome } from '@/lib/stay-dates';
import type { MarkVerifiedInput } from '@/api/ltr-reference-data.api';

interface Props {
  open: boolean;
  comune: string;
  subject: string;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (input: MarkVerifiedInput) => Promise<unknown>;
}

/**
 * "Segna verificato" (LT-13): the date of the check (today in Rome by default, never later) and the source it was
 * checked against. The backend stores both with the admin and keeps the previous values in the audit log. Mount it with
 * a `key` per target so the fields start empty for each one.
 */
export function LtrVerifyDialog({ open, comune, subject, isSubmitting, onOpenChange, onConfirm }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const [verifiedAt, setVerifiedAt] = useState(() => todayInRome());
  const [source, setSource] = useState('');
  const today = todayInRome();
  const valid = verifiedAt.length === 10 && verifiedAt <= today && source.trim().length > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    try {
      await onConfirm({ verifiedAt, source: source.trim() });
      onOpenChange(false);
    } catch {
      // Shown by the caller (toast); the panel stays open.
    }
  };

  return (
    <ListPanel open={open} onOpenChange={onOpenChange} testId="ltr-verify-panel"
      eyebrow={`${t('ltrReferenceData.markVerified')} · ${subject}`} title={comune} description={t('ltrReferenceData.verify.description')}
      footer={<>
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={() => onOpenChange(false)}>{t('ltrReferenceData.cancel')}</Button>
        <Button type="submit" form={formId} size="sm" variant="ink" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={!valid} loading={isSubmitting}>{t('ltrReferenceData.save')}</Button>
      </>}>
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <Field label={t('ltrReferenceData.verify.date')}>
          <Input id="ltr-verified-at" type="date" className="min-h-11" max={today} value={verifiedAt} onChange={(e) => setVerifiedAt(e.target.value)} required />
        </Field>
        <Field label={t('ltrReferenceData.verify.source')}>
          <Input id="ltr-verification-source" className="min-h-11" value={source} maxLength={500} placeholder={t('ltrReferenceData.verify.sourcePlaceholder')} onChange={(e) => setSource(e.target.value)} required />
        </Field>
      </form>
    </ListPanel>
  );
}
