import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useGenerateSeoPages, useSeoComuni } from '@/queries/use-admin-seo';

interface SeoGenerateButtonProps {
  className?: string;
  /** Opened also from elsewhere: the empty list has its own button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function SeoGenerateButton({ className, open, onOpenChange }: SeoGenerateButtonProps) {
  const { t } = useTranslation();
  const { data: comuni } = useSeoComuni();
  const generate = useGenerateSeoPages();
  const [ownOpen, setOwnOpen] = useState(false);
  const setOpen = onOpenChange ?? setOwnOpen;

  const confirm = () => {
    setOpen(false);
    generate.mutate({ comuneCodes: [], pageTypes: ['ComplianceGuide', 'TouristTaxCalc'], forceRegenerate: false });
  };

  return (
    <>
      <Button className={className} onClick={() => setOpen(true)} disabled={generate.isPending} data-testid="seo-regenerate-button">
        <Sparkles className="size-4" aria-hidden="true" />{t('admin.seo.generateAll')}
      </Button>
      <Dialog open={open ?? ownOpen} onOpenChange={setOpen}>
        <DialogContent data-testid="seo-regenerate-dialog">
          <DialogHeader>
            <DialogTitle>{t('admin.seo.confirmDialog.title')}</DialogTitle>
            <DialogDescription>{t('admin.seo.confirmDialog.description', { count: comuni?.length ?? 0 })}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('admin.seo.confirmDialog.cancel')}</Button>
            <Button variant="ink" onClick={confirm} data-testid="seo-regenerate-confirm">{t('admin.seo.confirmDialog.confirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
