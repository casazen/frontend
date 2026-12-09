import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { MarketingTemplate, TemplateLanguage } from '@/api/marketing-templates.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useDeleteTemplate } from '@/queries/marketing-templates';
import { marketingErrorText } from '../marketing-error';
import { TemplateEditorDialog, type TemplateEditorMode } from './template-editor-dialog';
import { TemplateGallery } from './template-gallery';

interface TemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUse: (template: MarketingTemplate) => void;
}

export function TemplatesDialog({ open, onOpenChange, onUse }: TemplatesDialogProps) {
  const { t } = useTranslation();
  const [language, setLanguage] = useState<TemplateLanguage | undefined>(undefined);
  const [editor, setEditor] = useState<TemplateEditorMode | null>(null);
  const [deleting, setDeleting] = useState<MarketingTemplate | null>(null);
  const remove = useDeleteTemplate();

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
            manage={{
              onCreate: (lang, via) => setEditor({ kind: 'create', language: lang, via }),
              onEdit: (template) => setEditor({ kind: 'edit', template }),
              onDuplicate: (template) => setEditor({ kind: 'duplicate', template }),
              onDelete: setDeleting,
            }}
          />
        </DialogContent>
      </Dialog>
      <TemplateEditorDialog
        mode={editor}
        onClose={() => setEditor(null)}
        onSaved={(saved) => {
          setLanguage(saved.language);
          toast.success(t('marketingTemplates.editor.saved'));
        }}
      />
      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title={t('marketingTemplates.delete.title')}
        description={t('marketingTemplates.delete.description', { name: deleting?.name ?? '' })}
        confirmLabel={t('marketingTemplates.delete.confirm')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await remove.mutateAsync(deleting.id);
          } catch (error) {
            toast.error(marketingErrorText(error, t));
            throw error;
          }
        }}
      />
    </>
  );
}
