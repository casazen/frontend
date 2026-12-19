import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SettingsPageView } from './use-settings-center';
import { useSeePlanPath } from './use-see-plan-path';

/**
 * A page of a module the plan does not include, opened by a billing administrator: what it does and the way to the plan, no
 * field. Contents and prices of the plans are on the subscription page, never repeated here; the API guards the paid actions.
 */
const ADDONS = new Set(['channels', 'direct-booking', 'compliance', 'identification', 'ai', 'ai-agents', 'messages-ai', 'operations', 'fiscal', 'sdi', 'revenue', 'crm']);

export function NotIncludedPage({ page }: { page: SettingsPageView }) {
  const { t } = useTranslation();
  const seePlan = useSeePlanPath();
  return (
    <div className="space-y-4" data-testid="settings-not-included">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display text-xl font-semibold">{page.title}</h1>
        <span className="inline-flex items-center gap-1 rounded-full border bg-muted px-2 py-0.5 text-xs font-medium">
          <Lock aria-hidden="true" className="size-3.5" />
          {t('settingsCenter.notIncluded.state')}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">{page.description}</p>
      {page.module && ADDONS.has(page.module) && (
        <p className="text-sm">{t('settingsCenter.notIncluded.module', { module: t(`commercial.addons.${page.module}.title`) })}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link to={seePlan}>{t('settingsCenter.notIncluded.seePlan')}</Link>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t('settingsCenter.notIncluded.adminOnly')}</p>
    </div>
  );
}
