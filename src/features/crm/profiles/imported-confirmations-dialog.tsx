import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { useSendImportedConfirmations } from '@/queries/crm';

interface ImportedConfirmationsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string | null;
}

/**
 * Asks, once, before writing to people who never asked: each imported address not confirmed and never asked gets one e-mail, that cannot be
 * taken back, and the daily limit of the org may leave some for another day. With no house it asks for every house the caller reaches.
 */
export function ImportedConfirmationsDialog({ open, onOpenChange, propertyId }: ImportedConfirmationsDialogProps) {
  const { t } = useTranslation();
  const send = useSendImportedConfirmations();

  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('crm.importedConfirmations.title')}
      description={t('crm.importedConfirmations.description')}
      consequences={[t('crm.importedConfirmations.once'), t('crm.importedConfirmations.final'), t('crm.importedConfirmations.limit')]}
      confirmLabel={t('crm.importedConfirmations.confirm')}
      isLoading={send.isPending}
      onConfirm={() => send.mutateAsync(propertyId).then(() => undefined)}
    />
  );
}
