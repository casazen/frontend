import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SettingsWizard } from '@/features/marketing/settings-wizard';
import { cn } from '@/lib/utils';

export function MarketingSettingsPage() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="marketing-settings-page">
      <PageHeader title={t('nav.marketingSettings')} description={t('settingsHub.marketing.description')} crumbs="auto" />
      <Card>
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <p className="text-sm text-muted-foreground">{t('settingsHub.marketing.text')}</p>
          <Button onClick={() => setOpen(true)}>
            <Settings2 aria-hidden="true" className="size-4" />
            {t('marketingStudio.settings')}
          </Button>
        </CardContent>
      </Card>
      <SettingsWizard open={open} onOpenChange={setOpen} />
    </div>
  );
}
