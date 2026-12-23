import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { MarketingTemplate, TemplateLanguage } from '@/api/marketing-templates.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { useDeleteTemplate } from '@/queries/marketing-templates';
import { marketingErrorText } from '../marketing-error';
import { TemplateEditorDialog, type TemplateEditorMode } from './template-editor-dialog';
import type { TemplateManageActions } from './template-gallery';

interface TemplateManagement {
  language: TemplateLanguage | undefined;
  setLanguage: (language: TemplateLanguage) => void;
  manage: TemplateManageActions;
  dialogs: ReactNode;
}

export function useTemplateManagement(): TemplateManagement {
  const { t } = useTranslation();
  const [language, setLanguage] = useState<TemplateLanguage | undefined>(undefined);
  const [editor, setEditor] = useState<TemplateEditorMode | null>(null);
  const [deleting, setDeleting] = useState<MarketingTemplate | null>(null);
  const remove = useDeleteTemplate();

  const manage: TemplateManageActions = {
    onCreate: (lang, via) => setEditor({ kind: 'create', language: lang, via }),
    onEdit: (template) => setEditor({ kind: 'edit', template }),
    onDuplicate: (template) => setEditor({ kind: 'duplicate', template }),
    onDelete: setDeleting,
  };

  const dialogs = (
    <>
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

  return { language, setLanguage, manage, dialogs };
}
