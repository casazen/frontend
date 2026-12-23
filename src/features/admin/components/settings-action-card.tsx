import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';

interface SettingsActionCardProps {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer: ReactNode;
  busy?: boolean;
  onClose: () => void;
  testId?: string;
}

/** A step to confirm next to the button that asked for it, inside the card of the page; on a phone it is a sheet from the bottom. */
export function SettingsActionCard({ title, description, children, footer, busy = false, onClose, testId }: SettingsActionCardProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  if (isPhone) {
    return (
      <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
        <DialogContent data-testid={testId}>
          <DialogHeader>
            <DialogTitle className="pe-6">{title}</DialogTitle>
            {description ? <DialogDescription asChild><div>{description}</div></DialogDescription> : null}
          </DialogHeader>
          <div className="min-w-0 space-y-3 text-sm">{children}</div>
          <DialogFooter className="gap-2">{footer}</DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  return <InlineCard {...{ title, description, footer, busy, onClose, testId }}>{children}</InlineCard>;
}

function InlineCard({ title, description, children, footer, busy, onClose, testId }: SettingsActionCardProps) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    const node = card.current;
    node?.focus({ preventScroll: true });
    node?.scrollIntoView?.({ block: 'nearest' });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected && (node?.contains(document.activeElement) || document.activeElement === document.body)) opener.focus();
    };
  }, []);

  return (
    <div ref={card} role="dialog" aria-labelledby={id} aria-describedby={description ? `${id}-text` : undefined} tabIndex={-1} data-testid={testId}
      className="min-w-0 space-y-2.5 rounded-lg border bg-card p-3 text-sm outline-none"
      onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); onClose(); } }}>
      <p id={id} className="text-[13px] font-semibold">{title}</p>
      {description ? <div id={`${id}-text`} className="text-[13px]">{description}</div> : null}
      {children}
      <div className="flex flex-wrap items-center justify-end gap-2">{footer}</div>
    </div>
  );
}
