import { useTranslation } from 'react-i18next';
import type { MarketingTemplate } from '@/api/marketing-templates.api';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TemplateGallery } from './template-gallery';
import { useTemplateManagement } from './use-template-management';

interface TemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUse: (template: MarketingTemplate) => void;
}

export function TemplatesDialog({ open, onOpenChange, onUse }: TemplatesDialogProps) {
  const { t } = useTranslation();
  const { language, setLanguage, manage, dialogs } = useTemplateManagement();

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:w-[96vw] sm:max-w-7xl" data-testid="templates-dialog">
          <DialogHeader>
            <DialogTitle>{t('marketingTemplates.dialog.title')}</DialogTitle>
            <DialogDescription>{t('marketingTemplates.dialog.description')}</DialogDescription>
          </DialogHeader>
          <TemplateGallery
            language={language}
            onLanguageChange={setLanguage}
            onUse={(template) => {
              onOpenChange(false);
              onUse(template);
            }}
            manage={manage}
          />
        </DialogContent>
      </Dialog>
      {dialogs}
    </>
  );
}
