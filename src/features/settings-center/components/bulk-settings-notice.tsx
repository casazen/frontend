import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useWorkspace } from '@/hooks/use-workspace';

export function BulkSettingsNotice({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  return (
    <Alert
      variant="info"
      action={hasPermission('short-rent', 'property.write')
        ? <Button asChild variant="outline" size="sm"><Link to={`${SETTINGS_ROOT}/properties/bulk`}>{t('settingsCenter.pages.properties_bulk.title')}</Link></Button>
        : undefined}
    >
      {children}
    </Alert>
  );
}
