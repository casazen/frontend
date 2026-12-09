import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutTemplate } from 'lucide-react';
import type { LocalEvent } from '@/api/marketing-studio.api';
import type { MarketingTemplate, TemplateApplied, TemplateLanguage } from '@/api/marketing-templates.api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TemplateApplyPanel } from './template-apply-panel';
import { TemplateGallery } from './template-gallery';

interface ChangeTemplateButtonProps {
  assetId: string;
  baseRevision: number;
  event: LocalEvent | null | undefined;
  senderName: string;
  disabled: boolean;
  onApplied: (applied: TemplateApplied) => void;
}

export function ChangeTemplateButton({ assetId, baseRevision, event, senderName, disabled, onApplied }: ChangeTemplateButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<TemplateLanguage | undefined>(undefined);
  const [chosen, setChosen] = useState<MarketingTemplate | null>(null);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) setChosen(null);
  };

  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)} data-testid="studio-change-template">
        <LayoutTemplate aria-hidden="true" className="size-4" />
        {t('marketingTemplates.change.button')}
      </Button>
      {disabled ? <p className="text-xs text-foreground/65">{t('marketingTemplates.change.saveFirst')}</p> : null}
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:w-[96vw] sm:max-w-7xl" data-testid="change-template-dialog">
          <DialogHeader>
            <DialogTitle>{t('marketingTemplates.change.title')}</DialogTitle>
            <DialogDescription>{t('marketingTemplates.change.description')}</DialogDescription>
          </DialogHeader>
          {chosen ? (
            <TemplateApplyPanel
              template={chosen}
              target={{ assetId, baseRevision, event }}
              senderName={senderName}
              onBack={() => setChosen(null)}
              onApplied={(applied) => {
                close(false);
                onApplied(applied);
              }}
            />
          ) : (
            <TemplateGallery language={language} onLanguageChange={setLanguage} onUse={setChosen} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
