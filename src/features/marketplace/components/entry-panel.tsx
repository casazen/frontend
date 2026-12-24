import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusedElement, rememberOpenerIfNone, takeOpener } from '@/components/shared/detail-drawer/detail-opener';
import { Button } from '@/components/ui/button';
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';

interface EntrySheetProps {
  open: boolean;
  onClose: () => void;
  testId: string;
  children: ReactNode;
}

/** 460 px on the right on a computer, a screen of its own on a phone. */
export function EntrySheet({ open, onClose, testId, children }: EntrySheetProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="bg-(--ink-800)/38" />
        <DialogPrimitive.Content
          data-detail-sheet=""
          data-testid={testId}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            rememberOpenerIfNone(focusedElement());
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-panel-body]')?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            const opener = takeOpener();
            if (!opener) return;
            event.preventDefault();
            opener.focus();
          }}
          className="fixed inset-0 z-50 flex flex-col bg-card text-foreground outline-none max-md:bg-background md:left-auto md:w-full md:max-w-115 md:border-l md:shadow-lg md:data-[state=open]:animate-in md:data-[state=open]:slide-in-from-right md:data-[state=open]:duration-300 md:data-[state=closed]:animate-out md:data-[state=closed]:slide-out-to-right md:data-[state=closed]:duration-200"
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

interface EntryPanelProps {
  title: string;
  status?: ReactNode;
  action?: ReactNode;
  footer?: boolean;
  children: ReactNode;
}

/** The inside of the sheet. On a phone the name and the way back are in the bar at the top, and the state is the first thing under it. */
export function EntryPanel({ title, status, action, footer = true, children }: EntryPanelProps) {
  const { t } = useTranslation();
  return (
    <>
      <header className="shrink-0 space-y-2 border-b bg-card px-5 py-3.5 max-md:flex max-md:min-h-14 max-md:items-center max-md:gap-1 max-md:space-y-0 max-md:px-1.5 max-md:py-1.5">
        <div className="flex items-center gap-2 max-md:hidden">
          <p className="flex-1 text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">{t('marketplace.detail.fallbackTitle')}</p>
          <DialogPrimitive.Close asChild>
            <Button type="button" variant="outline" size="icon" className="size-9" aria-label={t('shared.close')}>
              <X aria-hidden="true" className="size-4" />
            </Button>
          </DialogPrimitive.Close>
        </div>
        <DialogPrimitive.Close asChild>
          <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 md:hidden" aria-label={t('shared.back')}>
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Button>
        </DialogPrimitive.Close>
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:flex-1">
          <DialogTitle className="min-w-0 text-xl font-semibold leading-snug text-(--ink-800) wrap-break-word max-md:truncate max-md:text-base">{title}</DialogTitle>
          <span className="contents max-md:hidden">{status}</span>
        </div>
      </header>
      <div
        data-panel-body=""
        tabIndex={-1}
        data-testid="marketplace-entry-drawer-body"
        className="min-h-0 min-w-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4 outline-none wrap-break-word max-md:px-4 max-md:py-3"
      >
        {children}
      </div>
      {footer ? (
        <footer
          className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-background px-5 py-3 max-md:bg-card max-md:px-4 max-md:py-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:*:min-h-12 max-md:*:flex-1"
          data-testid="marketplace-entry-footer"
        >
          <DialogPrimitive.Close asChild>
            <Button type="button" variant="outline">{t('shared.close')}</Button>
          </DialogPrimitive.Close>
          {action}
        </footer>
      ) : null}
    </>
  );
}
