import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Filter, RefreshCw, Sparkles, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import type { AutomationDone } from './automation-panel';

export interface AutomationStepProps {
  /** The organization has not bought the AI module: the steps are shown, nothing is tried or switched on. */
  needsModule: boolean;
  /** Back to the list, when the panel opened from there. */
  onBack?: () => void;
  onClose: () => void;
  onDone: (done: AutomationDone) => void;
  onBusy: (busy: boolean) => void;
}

export function StepBar({ steps, current }: { steps: readonly string[]; current: number }) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t('automation.steps.label')} className="mb-5 flex gap-2 text-sm">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === current ? 'step' : undefined}
          className={cn('flex-1 border-t-[3px] pt-2', index === current ? 'border-(--ametista-700) font-semibold' : index < current ? 'border-(--ametista-300) text-muted-foreground' : 'text-muted-foreground')}>
          {step}
        </li>
      ))}
    </ol>
  );
}

interface FlowProps {
  when: ReactNode;
  only?: ReactNode;
  onlyLabel?: string;
  does: ReactNode;
  fail: ReactNode;
  withoutAi?: boolean;
}

export function Flow({ when, only, onlyLabel, does, fail, withoutAi = false }: FlowProps) {
  const { t } = useTranslation();
  const steps = [
    { label: t('automation.flow.when'), icon: Clock, tone: 'bg-[#e4edfd] text-[#1f4fa8]', body: when },
    ...(only ? [{ label: onlyLabel ?? t('automation.flow.onlyIf'), icon: Filter, tone: 'bg-[#fdf0d8] text-[#8a4b05]', body: only }] : []),
    { label: t(withoutAi ? 'automation.flow.casazen' : 'automation.flow.ai'), icon: withoutAi ? RefreshCw : Sparkles, tone: withoutAi ? 'bg-(--ink-700) text-white' : 'bg-(--ametista-700) text-white', body: does },
    { label: t('automation.flow.fail'), icon: Undo2, tone: 'bg-muted text-muted-foreground', body: fail },
  ];
  return (
    <ol className="space-y-4" data-testid="automation-flow">
      {steps.map(({ label, icon: Icon, tone, body }) => (
        <li key={label} className="flex gap-3.5">
          <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-full', tone)}><Icon className="size-4.5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-muted-foreground">{label}</p>
            <div className="mt-0.5 font-medium wrap-anywhere">{body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export interface ModeOption<T extends string> {
  value: T;
  label: string;
  hint: string;
}

export function ModeChoice<T extends string>({ legend, options, value, onChange }: { legend: string; options: readonly ModeOption<T>[]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={cn('flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border p-3 has-focus-visible:ring-2 has-focus-visible:ring-ring', value === option.value ? 'border-(--ametista-700) bg-(--ametista-50)' : 'bg-card')}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="mt-1 size-4 shrink-0 accent-(--ametista-700)" />
          <span className="min-w-0">
            <span className="block font-semibold">{option.label}</span>
            <span className="block text-sm text-muted-foreground">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function ModuleNeeded({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  return (
    <div className="mt-5 rounded-lg border border-(--ametista-300) bg-(--ametista-50) p-4" data-testid="automation-module">
      <p className="font-semibold">{t('automation.module.title')}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t('automation.module.body')}</p>
      <Button asChild className="mt-3 min-h-11">
        <Link to={flags.unifiedNavigation ? '/app/account/billing/plan' : '/app/short-rent/settings/plan'} onClick={onClose}>{t('automation.module.action')}</Link>
      </Button>
    </div>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-wrap gap-2 pt-6 *:min-h-11 *:flex-[1_1_9rem]">{children}</div>;
}
