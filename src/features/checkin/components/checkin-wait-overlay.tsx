import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

export function CheckInWaitOverlay({ message, children }: { message: string; children?: ReactNode }) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          tabIndex={-1}
          className="fixed start-1/2 top-1/2 z-[71] grid max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 justify-items-center gap-4 overflow-y-auto rounded-2xl bg-card p-6 text-center text-card-foreground shadow-xl"
          onOpenAutoFocus={event => {
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (document.activeElement === document.body && opener.current?.isConnected) opener.current.focus();
          }}
          onEscapeKeyDown={event => event.preventDefault()}
          onPointerDownOutside={event => event.preventDefault()}
        >
          <LoaderCircle aria-hidden="true" className="size-9 text-primary motion-safe:animate-spin" />
          <Dialog.Title aria-live="polite" className="text-lg font-semibold">{message}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
