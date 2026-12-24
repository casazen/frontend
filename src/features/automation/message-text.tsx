import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Textarea } from '@/components/ui/textarea';
import { TEMPLATE_VARIABLES } from '@/features/bookings/lib/scheduled-messages';
import { MESSAGE_LENGTH } from './automation-model';

/** The message as the guest reads it, with the data of the booking by name; the text with its variables is there to be changed. */
export function MessageText({ value, onChange, startOpen = false }: { value: string; onChange: (value: string) => void; startOpen?: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(startOpen);

  if (open) {
    return (
      <div className="space-y-1">
        <Textarea rows={5} maxLength={MESSAGE_LENGTH} value={value} aria-label={t('automation.message.label')} aria-describedby={`${id}-hint`} className="font-normal" data-testid="automation-message" onChange={(event) => onChange(event.target.value)} />
        <p id={`${id}-hint`} className="text-sm font-normal text-muted-foreground">{t('automation.message.hint')}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="rounded-md border p-3 leading-relaxed font-normal whitespace-pre-wrap" data-testid="automation-message-read">
        {value.split(/(\{\{[^{}]*\}\})/).map((part, index) => {
          const variable = part.startsWith('{{') ? TEMPLATE_VARIABLES.find(({ name }) => name === part.slice(2, -2).trim().toLowerCase()) : undefined;
          return variable
            ? <span key={index} className="rounded-sm bg-(--ametista-100) px-1.5 font-semibold text-(--ametista-700)">{t(variable.labelKey)}</span>
            : part;
        })}
      </p>
      <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-3" onClick={() => setOpen(true)} data-testid="automation-message-edit">{t('automation.message.edit')}</button>
    </div>
  );
}
