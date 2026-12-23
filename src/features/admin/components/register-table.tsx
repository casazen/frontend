import { useState, type ReactNode } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export const REGISTER_LINK = 'inline-flex items-center gap-1 rounded-sm text-[13px] text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11';

const PILL_TONES = {
  success: 'border-success-border bg-success-soft text-success-foreground',
  warning: 'border-warning-border bg-warning-soft text-warning-foreground',
  neutral: 'bg-muted text-foreground',
};

export type RegisterTone = keyof typeof PILL_TONES;

export function RegisterPill({ tone, icon: Icon, title, children, testId }: { tone: RegisterTone; icon?: LucideIcon; title?: string; children: ReactNode; testId?: string }) {
  return (
    <span title={title} data-testid={testId} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold', PILL_TONES[tone])}>
      {Icon ? <Icon className="size-3" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

interface RegisterColumn {
  label: string;
  end?: boolean;
}

/** The table of a register of the settings (tax rates, agreements, regions) from the tablet up. */
export function RegisterTable({ caption, columns, children, testId }: { caption: string; columns: readonly RegisterColumn[]; children: ReactNode; testId?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-testid={testId}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b bg-surface-2 text-xs text-muted-foreground">
            {columns.map(({ label, end }) => (
              <th key={label} scope="col" className={cn('px-3 py-3 font-semibold', end ? 'text-end' : 'text-start')}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:px-3 [&_td]:py-2.5 [&_tr:last-child]:border-0 [&_tr]:border-b">{children}</tbody>
      </table>
    </div>
  );
}

export function RegisterList({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return <ul aria-label={label} data-testid={testId} className="divide-y rounded-lg border bg-card">{children}</ul>;
}

/** A row of a register on a phone: the name opens it, the rest is one line of facts. */
export function RegisterListRow({ name, facts, onOpen, action, disabled, testId }: { name: string; facts: readonly (string | null | undefined | false)[]; onOpen: () => void; action: ReactNode; disabled?: boolean; testId?: string }) {
  return (
    <li className="flex items-center gap-2 px-3 py-1.5" data-testid={testId}>
      <button type="button" disabled={disabled} onClick={onOpen} className="min-h-11 min-w-0 flex-1 rounded-sm text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block text-sm font-semibold text-primary-text">{name}</span>
        <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">{facts.filter(Boolean).join(' · ')}</span>
      </button>
      {action}
    </li>
  );
}

interface RegisterAction {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

/** «…» of a phone row: its actions in a sheet. */
export function RegisterRowActions({ name, actions }: { name: string; actions: readonly RegisterAction[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-haspopup="dialog" aria-label={t('admin.register.actionsOn', { name })} onClick={() => setOpen(true)}>
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogDescription className="text-xs">{t('admin.register.actions')}</DialogDescription>
            <DialogTitle>{name}</DialogTitle>
          </DialogHeader>
          <ul className="divide-y">
            {actions.map(({ label, icon: Icon, onSelect, danger }) => (
              <li key={label}>
                <button type="button" onClick={() => { setOpen(false); onSelect(); }}
                  className={cn('flex min-h-12 w-full items-center gap-2.5 rounded-sm text-start text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', danger && 'text-danger-foreground')}>
                  <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Nothing in the register, or nothing that matches the search. */
export function RegisterEmpty({ icon: Icon, title, action, testId }: { icon: LucideIcon; title: string; action?: ReactNode; testId?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-7 text-center" role="status" data-testid={testId}>
      <span className="grid size-10 place-items-center rounded-md bg-primary-soft text-primary-text"><Icon className="size-4" aria-hidden="true" /></span>
      <p className="text-[15px] font-semibold">{title}</p>
      {action}
    </div>
  );
}
