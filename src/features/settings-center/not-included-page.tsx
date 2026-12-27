import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { settingsPageKeys } from './settings-catalog';
import type { SettingsPageView } from './use-settings-center';
import { useSeePlanPath } from './use-see-plan-path';

/**
 * A page of a module the plan does not include, opened by a billing administrator: what it does and the way to the plan, no
 * field. Contents and prices of the plans are on the subscription page, never repeated here; the API guards the paid actions.
 */
const ADDONS = new Set(['channels', 'direct-booking', 'compliance', 'identification', 'ai', 'ai-agents', 'messages-ai', 'operations', 'fiscal', 'sdi', 'revenue', 'crm']);

/** What stays available without the module: the documents and their XML are prepared without the SDI service (board 14c). */
const AVAILABLE_TODAY: Record<string, { lines: string[]; action: { labelKey: string; path: () => string } }> = {
  sdi: {
    lines: ['settingsCenter.notIncluded.today.sdi.prepare', 'settingsCenter.notIncluded.today.sdi.xml'],
    action: { labelKey: 'settingsCenter.notIncluded.today.sdi.action', path: monthDocumentsPath },
  },
};

function monthDocumentsPath(today = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const last = new Date(year, month, 0).getDate();
  return `/app/short-rent/fiscal/documents?from=${year}-${pad(month)}-01&to=${year}-${pad(month)}-${pad(last)}`;
}

export function NotIncludedPage({ page }: { page: SettingsPageView }) {
  const { t, i18n } = useTranslation();
  const seePlan = useSeePlanPath();
  const today = page.module ? AVAILABLE_TODAY[page.module] : undefined;
  const reasonKey = [settingsPageKeys(page.def).notIncludedKey, `settingsCenter.notIncluded.modules.${page.module}`].find((key) => i18n.exists(key));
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
      {page.module && reasonKey ? (
        <p className="text-sm">{t(reasonKey)}</p>
      ) : page.module && ADDONS.has(page.module) && (
        <p className="text-sm">{t('settingsCenter.notIncluded.module', { module: t(`commercial.addons.${page.module}.title`) })}</p>
      )}
      {today && (
        <section className="rounded-lg border bg-muted/40 p-4" aria-labelledby="not-included-today" data-testid="settings-not-included-today">
          <h2 id="not-included-today" className="text-base font-semibold">{t('settingsCenter.notIncluded.today.title')}</h2>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
            {today.lines.map((key) => (
              <li key={key}>
                <Trans i18nKey={key} components={{ page: <Link to={`${SETTINGS_ROOT}/payments/invoicing`} className="font-medium text-primary-text underline-offset-4 hover:underline" /> }} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-col-reverse gap-2 rounded-xl border bg-card/95 p-3 backdrop-blur md:static md:mx-0 md:flex-row md:flex-wrap md:rounded-none md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <Button asChild>
          <Link to={seePlan}>{t('settingsCenter.notIncluded.seePlan')}</Link>
        </Button>
        {today && (
          <Button asChild variant="outline">
            <Link to={today.action.path()} data-testid="settings-not-included-action">{t(today.action.labelKey)}</Link>
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{t('settingsCenter.notIncluded.adminOnly')}</p>
    </div>
  );
}
