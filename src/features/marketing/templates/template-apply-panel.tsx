import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, LayoutTemplate } from 'lucide-react';
import type { LocalEvent, SubjectKind } from '@/api/marketing-studio.api';
import { marketingTemplatesApi, type MarketingTemplate, type TemplateApplied, type TemplateInput } from '@/api/marketing-templates.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useApplyTemplate } from '@/queries/marketing-templates';
import { marketingErrorText } from '../marketing-error';
import { EmailRenderPreview } from '../studio/email-render-preview';
import { inputsToAsk, missingInputs } from './template-model';

export interface TemplateTarget {
  propertyId?: string | null;
  subjectKind?: SubjectKind | null;
  segmentId?: string;
  event?: LocalEvent | null;
  assetId?: string;
  baseRevision?: number;
}

interface TemplateApplyPanelProps {
  template: MarketingTemplate;
  target: TemplateTarget;
  senderName: string;
  onApplied: (applied: TemplateApplied) => void;
  onBack?: () => void;
}

export function TemplateApplyPanel({ template, target, senderName, onApplied, onBack }: TemplateApplyPanelProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<Partial<Record<TemplateInput, string>>>({});
  const apply = useApplyTemplate();
  const asked = inputsToAsk(template, target.event);
  const missing = missingInputs(template, target.event, values);

  const request = useMemo(
    () => ({
      template: template.key,
      language: template.language,
      propertyId: target.assetId ? undefined : (target.propertyId ?? null),
      subjectKind: target.assetId ? undefined : (target.subjectKind ?? null),
      variables: Object.fromEntries(Object.entries(values).filter(([, value]) => value?.trim())),
      sourceEvent: target.event ?? undefined,
      assetId: target.assetId,
    }),
    [template.key, template.language, target.assetId, target.propertyId, target.subjectKind, target.event, values],
  );
  const debounced = useDebouncedValue(request, 450);
  const preview = useQuery({
    queryKey: ['marketing-template-preview', JSON.stringify(debounced)],
    queryFn: () => marketingTemplatesApi.preview(debounced),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const submit = () =>
    apply.mutate(
      { ...request, segmentId: target.assetId ? undefined : target.segmentId, baseRevision: target.baseRevision },
      { onSuccess: (applied) => onApplied(applied) },
    );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]" data-testid="template-apply">
      <div className="space-y-4">
        {onBack ? (
          <Button type="button" variant="ghost" size="sm" onClick={onBack} data-testid="template-back">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('marketingTemplates.apply.back')}
          </Button>
        ) : null}
        <div className="flex items-start gap-2 rounded-xl bg-primary-soft/70 p-3 text-sm">
          <LayoutTemplate aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-text" />
          <span>
            <span className="block font-semibold">{template.name}</span>
            {t(target.assetId ? 'marketingTemplates.apply.replaceIntro' : 'marketingTemplates.apply.intro')}
          </span>
        </div>
        {target.event && template.inputs.some((input) => input === 'event_name' || input === 'event_date') ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-primary-text" data-testid="template-event">
            <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
            {t('marketingTemplates.apply.eventFilled', { name: target.event.name })}
          </p>
        ) : null}
        {asked.length > 0 ? (
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">{t('marketingTemplates.apply.inputsTitle')}</legend>
            {asked.map((input) => (
              <div key={input} className="space-y-1.5">
                <Label htmlFor={`template-input-${input}`}>{t(`marketingTemplates.inputs.${input}.label`)}</Label>
                <Input
                  id={`template-input-${input}`}
                  value={values[input] ?? ''}
                  maxLength={80}
                  inputMode={input === 'min_nights' ? 'numeric' : undefined}
                  placeholder={t(`marketingTemplates.inputs.${input}.placeholder`)}
                  onChange={(event) => setValues((current) => ({ ...current, [input]: event.target.value }))}
                  data-testid={`template-input-${input}`}
                />
              </div>
            ))}
            <p className="text-xs text-foreground/65">{t('marketingTemplates.apply.inputsHint')}</p>
          </fieldset>
        ) : null}
        {apply.isError ? <Alert variant="danger">{marketingErrorText(apply.error, t)}</Alert> : null}
        <Button type="button" onClick={submit} loading={apply.isPending} disabled={missing.length > 0 || apply.isPending} data-testid="template-apply-submit">
          {t(target.assetId ? 'marketingTemplates.apply.replace' : 'marketingTemplates.apply.apply')}
        </Button>
        {missing.length > 0 ? <p className="text-sm text-foreground/70">{t('marketingTemplates.apply.missing')}</p> : null}
      </div>
      <div className="min-w-0 space-y-2 rounded-2xl bg-muted/40 p-3 sm:p-4">
        <h4 className="text-sm font-semibold">{t('marketingTemplates.apply.preview')}</h4>
        {preview.isError ? <Alert variant="warning">{marketingErrorText(preview.error, t)}</Alert> : null}
        <EmailRenderPreview rendered={preview.data} senderName={senderName} device="desktop" loading={preview.isPending} stale={preview.isFetching} />
      </div>
    </div>
  );
}
