import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';

interface AgentPanelProps {
  title: ReactNode;
  withAi?: boolean;
  /** Under the body: the way out first, what the panel is for last. */
  footer?: ReactNode;
  /** While something is being sent the panel stays: closing it would hide the answer. */
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}

/** The panels open from a list, a notice or by themselves: the focus goes back to what opened them, or to the page when that is gone. */
function returnFocus(event: Event, opener: Element | null) {
  event.preventDefault();
  if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) opener.focus();
  else if (document.activeElement === document.body) document.getElementById('main-content')?.focus({ preventScroll: true });
}

/** The panel on the side of «Agenti AI»; on a phone it comes up from below. Opening another page closes it. */
export function AgentPanel({ title, withAi = true, footer, busy = false, onClose, children, testId }: AgentPanelProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const { pathname } = useLocation();
  const [openedOn] = useState(pathname);
  const [opener] = useState(() => document.activeElement);
  useWizardOpenFlag();
  useEffect(() => {
    if (pathname !== openedOn) onClose();
  }, [pathname, openedOn, onClose]);
  const Icon = withAi ? Sparkles : RefreshCw;

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        aria-describedby={undefined}
        data-testid={testId}
        onCloseAutoFocus={(event) => returnFocus(event, opener)}
        className={cn('gap-0 bg-card p-0 [&>button:last-child]:hidden', phone ? 'max-h-[92dvh]' : 'w-full max-w-lg sm:max-w-lg')}
      >
        <div className={cn('shrink-0 border-b px-6 pb-5', phone ? 'pt-1' : 'pt-5')}>
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-md', withAi ? 'bg-(--ametista-100) text-(--ametista-700)' : 'bg-(--ink-100) text-(--ink-700)')}>
              <Icon className="size-4" />
            </span>
            <span className="flex-1 text-[13px] font-semibold text-(--stone-700)">{t(withAi ? 'agents.panel.withAi' : 'agents.panel.withoutAi')}</span>
            <SheetClose className="-me-2.5 grid size-11 place-items-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" aria-label={t('agents.panel.close')} disabled={busy}>
              <X aria-hidden="true" className="size-5" />
            </SheetClose>
          </div>
          <SheetTitle className="mt-4 font-sans text-[17px] font-semibold leading-snug tracking-normal wrap-anywhere">{title}</SheetTitle>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <div className="flex shrink-0 flex-wrap gap-2 border-t px-6 py-3.5 *:min-h-11">{footer}</div> : null}
      </SheetContent>
    </Sheet>
  );
}

/** What CasaZen says, without a box: the name above, the words below. */
export function CasaZenSays({ children }: { children: ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-(--stone-700)">CasaZen</p>
      <p className="mt-0.5 text-[15px]">{children}</p>
    </div>
  );
}

export function PanelAlert({ tone, title, children }: { tone: 'danger' | 'warning'; title: string; children?: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('rounded-lg px-3.5 py-3 text-sm', tone === 'danger' ? 'border border-danger-border bg-danger-soft text-danger-foreground' : 'bg-warning-soft text-warning-foreground')}
    >
      <p className="font-semibold wrap-anywhere">{title}</p>
      {children ? <p className="mt-0.5 wrap-anywhere">{children}</p> : null}
    </div>
  );
}
