import { useId, useState, type KeyboardEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Camera, Check, Plus, X } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { checklistItemKey } from '@/features/service-requests/lib/work-proof';
import { useWorkProofTemplate } from '@/queries/use-service-requests';
import type { ServiceRequestContextKey } from '@/types/service-request';
import { normalizeChecklistExtras, type RequestValues } from './request-model';

export function ChecklistSection() {
  const { control, setValue } = useFormContext<RequestValues>();
  const [category, extras = []] = useWatch({ control, name: ['category', 'checklistExtras'] });
  return <ChecklistEditor category={category} extras={extras} onChange={(next) => setValue('checklistExtras', next, { shouldDirty: true })} />;
}

interface ChecklistEditorProps {
  category: string;
  extras: string[];
  onChange: (extras: string[]) => void;
  context?: ServiceRequestContextKey;
}

// The default list of the category, which the host reads, and the host's own points, which go with the request as `checklistExtras`.
export function ChecklistEditor({ category, extras, onChange, context = 'short-rent' }: ChecklistEditorProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const hintId = useId();
  const template = useWorkProofTemplate(category, context);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  if (!template.data) return null;
  const { items, maxExtras, maxExtraLength, proofKind, requiredBeforePhotos, requiredAfterPhotos } = template.data;
  const full = extras.length >= maxExtras;

  const add = () => {
    const point = normalizeChecklistExtras([draft])[0];
    if (!point) return;
    if (extras.some((extra) => extra.toLocaleLowerCase() === point.toLocaleLowerCase())) {
      setError(t('requestWizard.checklist.duplicate'));
      return;
    }
    onChange([...extras, point]);
    setDraft('');
    setError('');
  };

  const remove = (index: number) => onChange(extras.filter((_, position) => position !== index));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    // Enter would submit the step: here it adds the point.
    event.preventDefault();
    add();
  };

  return (
    <PlainSection title={t('requestWizard.checklist.title')} data-testid="request-checklist">
      <div className="space-y-4 text-sm">
        <p className="text-foreground/70">{t('requestWizard.checklist.intro')}</p>
        <ul className="space-y-2" aria-label={t('requestWizard.checklist.defaultLabel')}>
          {items.map((id) => (
            <li key={id} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/60" />
              <span className="min-w-0 break-words">{t(checklistItemKey(id))}</span>
            </li>
          ))}
        </ul>

        {extras.length > 0 ? (
          <ul className="space-y-2" aria-label={t('requestWizard.checklist.extrasLabel')} data-testid="request-checklist-extras">
            {extras.map((extra, index) => (
              <li key={extra} className="flex items-start gap-2 rounded-md bg-muted px-3 py-2">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/60" />
                <span className="min-w-0 flex-1 break-words">{extra}</span>
                <span className="shrink-0 text-xs text-foreground/60">{t('requestWizard.checklist.yours')}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 shrink-0"
                  aria-label={t('requestWizard.checklist.remove', { point: extra })}
                  onClick={() => remove(index)}
                >
                  <X aria-hidden="true" className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        {full ? (
          <p className="text-foreground/70" data-testid="request-checklist-full">{t('requestWizard.checklist.full', { max: maxExtras })}</p>
        ) : (
          <div className="space-y-1">
            <label htmlFor={inputId} className="font-medium">{t('requestWizard.checklist.addLabel')}</label>
            <div className="flex gap-2">
              <Input
                id={inputId}
                value={draft}
                maxLength={maxExtraLength}
                placeholder={t('requestWizard.checklist.placeholder')}
                aria-describedby={hintId}
                aria-invalid={error !== '' || undefined}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError('');
                }}
                onKeyDown={onKeyDown}
                data-testid="request-checklist-input"
              />
              <Button type="button" variant="outline" onClick={add} disabled={draft.trim() === ''} data-testid="request-checklist-add">
                <Plus aria-hidden="true" className="size-4" />
                {t('requestWizard.checklist.add')}
              </Button>
            </div>
            <p id={hintId} className={error ? 'text-destructive' : 'text-foreground/60'} role={error ? 'alert' : undefined}>
              {error || t('requestWizard.checklist.hint', { count: extras.length, max: maxExtras })}
            </p>
          </div>
        )}

        <p className="flex items-start gap-2 text-foreground/70" data-testid="request-checklist-proof">
          <Camera aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">
            {proofKind === 'GuestService' || requiredAfterPhotos === 0
              ? t('requestWizard.checklist.proofGuest')
              : requiredBeforePhotos > 0
                ? t('requestWizard.checklist.proofBefore', { before: requiredBeforePhotos, count: requiredAfterPhotos })
                : t('requestWizard.checklist.proofAfter', { count: requiredAfterPhotos })}
          </span>
        </p>
      </div>
    </PlainSection>
  );
}
