import { useId, type ReactNode, type Ref } from 'react';
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { PanelAlert } from '../components/agent-panel';
import { OutcomeRow } from '../builder/builder-parts';

/**
 * These are accesses to somebody else's site: the browser must neither fill in the password of CasaZen nor offer to keep this one next to it. Only a code that has just arrived in a
 * message may come up by itself.
 */
const FIELDS = {
  username: { type: 'text', autoComplete: 'off', maxLength: 200 },
  password: { type: 'password', autoComplete: 'new-password', maxLength: 200 },
  key: { type: 'password', autoComplete: 'off', maxLength: 200 },
  code: { type: 'text', autoComplete: 'one-time-code', maxLength: 12, inputMode: 'numeric' },
} as const;

interface AccessFieldProps {
  kind: keyof typeof FIELDS;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  disabled?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function AccessField({ kind, label, value, onChange, hint, disabled, ref }: AccessFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {hint ? <p id={`${id}-hint`} className="text-[13px] text-(--stone-700)">{hint}</p> : null}
      <Input
        ref={ref}
        id={id}
        {...FIELDS[kind]}
        required
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-1.5 h-11 md:text-base"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function AgreeBox({ title, detail, checked, onChange, disabled }: { title: string; detail?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} aria-labelledby={`${id}-title`} aria-describedby={detail ? `${id}-detail` : undefined} className="mt-0.5 size-[18px] shrink-0 accent-(--ink-700)" />
      <span className="min-w-0">
        <span id={`${id}-title`} className="block text-[15px] font-medium wrap-anywhere">{title}</span>
        {detail ? <span id={`${id}-detail`} className="mt-0.5 block text-sm text-(--stone-700) wrap-anywhere">{detail}</span> : null}
      </span>
    </label>
  );
}

/** Why a send did not work. The words come from the server or from here, never from what was typed. */
export function SendProblem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return error ? <PanelAlert tone="danger" title={getProblemMessage(error, t) ?? t('agents.errors.portal')} /> : null;
}

export function ResultRow({ ok, title, detail }: { ok: boolean; title: string; detail?: string | null }) {
  const { t } = useTranslation();
  const Icon = ok ? Check : X;
  return (
    <OutcomeRow
      icon={<Icon aria-hidden="true" className="size-4" />}
      tone={ok ? 'bg-success-soft text-success-foreground' : 'bg-warning-soft text-warning-foreground'}
      state={t(ok ? 'agents.check.yes' : 'agents.check.no')}
      title={title}
      detail={detail}
    />
  );
}

export function ResultList({ children }: { children: ReactNode }) {
  return <ul role="list">{children}</ul>;
}
