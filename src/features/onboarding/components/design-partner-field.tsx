import { useId, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DesignPartnerApi, type DesignPartnerCode } from '@/api/design-partner.api';
import { getProblemMessage } from '@/lib/api-errors';
import { normalizePartnerCode } from '../design-partner';

interface Props {
  value: DesignPartnerCode | null;
  disabled?: boolean;
  onChange: (code: DesignPartnerCode | null) => void;
}

export function DesignPartnerField({ value, disabled, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const check = useMutation({ mutationFn: DesignPartnerApi.check });

  function apply() {
    const code = normalizePartnerCode(text);
    if (!code) {
      setError(t('commercial.designPartner.invalid'));
      return;
    }
    setError(null);
    check.mutate(code, {
      onSuccess: result => { onChange(result); setText(''); },
      onError: err => setError(getProblemMessage(err, t) ?? t('commercial.designPartner.invalid')),
    });
  }

  if (value)
    return <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#467b67]/40 bg-[#467b67]/5 p-3 text-sm">
      <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-[#467b67]" aria-hidden="true" />
        {t('commercial.designPartner.applied', { code: value.code, percent: value.percentOff, months: value.durationMonths })}</span>
      <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(null)}>{t('commercial.designPartner.remove')}</Button>
    </div>;

  return <div className="space-y-2">
    <label htmlFor={id} className="text-sm font-medium">{t('commercial.designPartner.label')}</label>
    <div className="flex flex-wrap gap-2">
      <Input id={id} className="min-w-0 flex-1 uppercase" autoComplete="off" maxLength={32} value={text} disabled={disabled || check.isPending}
        aria-invalid={!!error} aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onChange={event => { setText(event.target.value); setError(null); }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } }} />
      <Button type="button" variant="outline" loading={check.isPending} disabled={disabled || !text.trim()} onClick={apply}>{t('commercial.designPartner.apply')}</Button>
    </div>
    {error ? <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
      : <p id={`${id}-hint`} className="text-xs text-muted-foreground">{t('commercial.designPartner.hint')}</p>}
  </div>;
}
