import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface MarketplaceDialogProps {
  title: string;
  description?: string;
  backLabel?: string;
  onClose: () => void;
  onSubmit?: () => void;
  footer: ReactNode;
  children: ReactNode;
  testId?: string;
}

/** The windows of the Marketplace: in the middle on a computer, the whole screen on a phone with the way back at the top and the actions at the bottom. */
export function MarketplaceDialog({ title, description, backLabel, onClose, onSubmit, footer, children, testId }: MarketplaceDialogProps) {
  const { t } = useTranslation();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onSubmit?.();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        sheetOnPhone={false}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-card p-0 max-md:inset-0 max-md:max-h-none max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:border-0 max-md:bg-background md:rounded-xl [&>button]:hidden"
      >
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col" data-testid={testId}>
          <div className="flex shrink-0 items-center gap-1 px-5 pt-4.5 max-md:min-h-14 max-md:border-b max-md:bg-card max-md:px-1.5 max-md:py-1.5">
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 md:hidden" onClick={onClose} aria-label={backLabel ?? t('shared.back')}>
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <DialogTitle className="min-w-0 flex-1 text-lg font-bold leading-snug wrap-break-word max-md:truncate max-md:text-base">{title}</DialogTitle>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-3 max-md:px-4">
            {description ? <DialogDescription className="text-[13px] text-foreground">{description}</DialogDescription> : null}
            {children}
          </div>
          <div className="flex shrink-0 justify-end gap-2 px-5 pb-4.5 max-md:border-t max-md:bg-card max-md:px-4 max-md:py-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] md:*:h-9 md:*:px-3 md:*:text-[13px] max-md:*:min-h-12 max-md:*:flex-1" data-dialog-footer="">
            {footer}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
