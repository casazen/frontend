import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { getProblemMessage } from '@/lib/api-errors';

export function MarketingError({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert variant="danger" icon={AlertCircle} title={t('shared.error')}>
      {getProblemMessage(error, t) ?? t('campaigns.loadError')}
    </Alert>
  );
}
