import { useId, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { SETTLEMENT_CHANNELS, SETTLEMENT_DATE_REFERENCES, type SettlementChannel, type SettlementDateReference } from '@/types';
import type { RowErrors } from '../settlement-model';

interface ChannelChecklistProps {
  value: readonly SettlementChannel[];
  onChange: (channels: SettlementChannel[]) => void;
  error?: string;
  testId: string;
}

export function ChannelChecklist({ value, onChange, error, testId }: ChannelChecklistProps) {
  const { t } = useTranslation();
  const errorId = useId();
  const toggle = (channel: SettlementChannel, checked: boolean) =>
    onChange(SETTLEMENT_CHANNELS.filter((candidate) => (candidate === channel ? checked : value.includes(candidate))));
  return (
    <fieldset className="min-w-0" aria-describedby={error ? errorId : undefined} data-testid={testId}>
      <legend className="mb-1.5 text-sm font-medium">{t('ownerSettlement.fields.channels')}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {SETTLEMENT_CHANNELS.map((channel) => (
          <label key={channel} className="flex min-h-9 items-center gap-2 text-sm pointer-coarse:min-h-11">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={value.includes(channel)}
              onChange={(event) => toggle(channel, event.target.checked)}
              data-testid={`${testId}-${channel}`}
            />
            {t(`ownerSettlement.channels.${channel}`)}
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm text-destructive">
          {t(error)}
        </p>
      ) : null}
    </fieldset>
  );
}

interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  testId: string;
}

export function CheckboxField({ label, checked, onChange, hint, testId }: CheckboxFieldProps) {
  const hintId = useId();
  return (
    <div className="min-w-0">
      <label className="flex min-h-10 items-center gap-2 text-sm font-medium pointer-coarse:min-h-11">
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-primary"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={hint ? hintId : undefined}
          data-testid={testId}
        />
        <span className="min-w-0 break-words">{label}</span>
      </label>
      {hint ? (
        <p id={hintId} className="break-words text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface ChoiceFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly T[];
  labelOf: (value: T) => string;
  onChange: (value: T) => void;
  hint?: string;
  error?: string;
  testId: string;
}

export function ChoiceField<T extends string>({ label, value, options, labelOf, onChange, hint, error, testId }: ChoiceFieldProps<T>) {
  return (
    <Field label={label} hint={hint} error={error}>
      <Select value={value} onChange={(event) => onChange(event.target.value as T)} data-testid={testId}>
        {options.map((option) => (
          <option key={option} value={option}>
            {labelOf(option)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

interface NumberFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  optional?: boolean;
  disabled?: boolean;
  testId: string;
}

export function NumberField({ label, value, onChange, error, hint, optional, disabled, testId }: NumberFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      <Input inputMode="decimal" autoComplete="off" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} data-testid={testId} />
    </Field>
  );
}

export function DateReferenceField({ value, onChange, testId }: { value: SettlementDateReference; onChange: (value: SettlementDateReference) => void; testId: string }) {
  const { t } = useTranslation();
  return (
    <ChoiceField
      label={t('ownerSettlement.fields.dateReference')}
      value={value}
      options={SETTLEMENT_DATE_REFERENCES}
      labelOf={(option) => t(`ownerSettlement.dateReference.${option}`)}
      onChange={onChange}
      testId={testId}
    />
  );
}

interface ValidityFieldsProps {
  validFrom: string;
  validTo: string;
  errors: RowErrors;
  onChange: (patch: { validFrom?: string; validTo?: string }) => void;
  testId: string;
}

export function ValidityFields({ validFrom, validTo, errors, onChange, testId }: ValidityFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('ownerSettlement.fields.validFrom')} error={errors.validFrom}>
        <Input type="date" value={validFrom} onChange={(event) => onChange({ validFrom: event.target.value })} data-testid={`${testId}-from`} />
      </Field>
      <Field label={t('ownerSettlement.fields.validTo')} optional error={errors.validTo}>
        <Input type="date" value={validTo} onChange={(event) => onChange({ validTo: event.target.value })} data-testid={`${testId}-to`} />
      </Field>
    </>
  );
}

interface RowCardProps {
  title: string;
  past: boolean;
  onRemove: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  testId: string;
  children: ReactNode;
}

export function RowCard({ title, past, onRemove, onMoveUp, onMoveDown, testId, children }: RowCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <article aria-labelledby={titleId} className={cn('min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5', past && 'bg-muted/40')} data-testid={testId}>
      <header className="flex flex-wrap items-center gap-2">
        <h3 id={titleId} className="min-w-0 flex-1 break-words text-sm font-semibold">
          {title}
          {past ? <span className="ml-2 text-xs font-normal text-muted-foreground">{t('ownerSettlement.pastRow')}</span> : null}
        </h3>
        {onMoveUp ? (
          <Button type="button" variant="ghost" size="icon" aria-label={t('ownerSettlement.actions.moveUp', { row: title })} onClick={onMoveUp} data-testid={`${testId}-up`}>
            <ArrowUp aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        {onMoveDown ? (
          <Button type="button" variant="ghost" size="icon" aria-label={t('ownerSettlement.actions.moveDown', { row: title })} onClick={onMoveDown} data-testid={`${testId}-down`}>
            <ArrowDown aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        <Button type="button" variant="ghost" size="icon" aria-label={t('ownerSettlement.actions.remove', { row: title })} onClick={onRemove} data-testid={`${testId}-remove`}>
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      </header>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </article>
  );
}

export function FullWidth({ children }: { children: ReactNode }) {
  return <div className="min-w-0 sm:col-span-2 lg:col-span-3">{children}</div>;
}
