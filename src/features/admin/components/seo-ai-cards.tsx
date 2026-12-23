import { Coins, Settings, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PanelSection } from '@/components/shared/panel-section';
import { StatusPill } from '@/components/shared/status/status-pill';
import { STATUS_ICONS } from '@/components/shared/status/status-icons';
import { useAiSettings, usePlatformAiBudget } from '@/queries/use-admin-seo';
import { SectionTitle } from './section-title';

const AI_SETTINGS_PATH = '/app/admin/ai';

export function SeoAiBudgetCard() {
  const { t, i18n } = useTranslation();
  const budget = usePlatformAiBudget();
  return (
    <PanelSection testId="seo-ai-budget-card" title={<SectionTitle icon={Coins}>{t('admin.seo.aiBudget')}</SectionTitle>}>
      {budget.isLoading ? <p className="text-sm text-muted-foreground">{t('admin.seo.budgetLoading')}</p>
        : budget.isError || !budget.data ? <p className="text-sm text-destructive" data-testid="seo-ai-budget-error">{t('admin.seo.budgetError')}</p>
          : <>
            <p className="text-[22px] font-semibold leading-tight tabular-nums">
              {t('admin.seo.budgetTokens', {
                used: budget.data.tokensUsedThisMonth.toLocaleString(i18n.language),
                cap: budget.data.monthlyTokenCap.toLocaleString(i18n.language),
              })}
            </p>
            <p className="text-xs text-muted-foreground">{t('admin.seo.budgetPeriod')}</p>
          </>}
    </PanelSection>
  );
}

export function SeoAiSettingsCard() {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useAiSettings();
  return (
    <PanelSection testId="seo-ai-settings-card" title={<SectionTitle icon={Sparkles}>{t('admin.seo.ai.title')}</SectionTitle>}>
      {isLoading ? <p className="text-sm text-muted-foreground">{t('admin.seo.ai.loading')}</p>
        : isError || !data ? <p className="text-sm text-destructive" data-testid="seo-ai-settings-error">{t('admin.seo.ai.loadError')}</p>
          : <div className="space-y-2" data-testid="seo-ai-settings-status">
            <StatusPill tone={data.externalActive ? 'success' : 'neutral'} icon={STATUS_ICONS[data.externalActive ? 'check' : 'circle-dashed']}>
              {data.externalActive ? t('admin.seo.ai.statusActive', { provider: data.provider }) : t('admin.seo.ai.inactive')}
            </StatusPill>
            {data.externalActive ? null : <p className="text-xs text-muted-foreground">{t('admin.seo.ai.statusInactive')}</p>}
          </div>}
      <Link to={AI_SETTINGS_PATH} data-testid="seo-ai-settings-link"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary-text underline-offset-4 hover:underline pointer-coarse:min-h-11">
        <Settings className="size-4" aria-hidden="true" />{t('admin.seo.ai.openSettings')}
      </Link>
    </PanelSection>
  );
}

const TILE = 'min-w-0 rounded-lg border bg-card px-3 py-2';

/** The two cards above on a phone, as the board draws them: a number each, side by side. */
export function SeoAiTiles() {
  const { t, i18n } = useTranslation();
  const budget = usePlatformAiBudget();
  const settings = useAiSettings();
  const short = (value: number) => {
    const [size, unit] = value >= 1_000_000 ? [1_000_000, 'M'] : value >= 1_000 ? [1_000, 'k'] : [1, ''];
    return (value / size).toLocaleString(i18n.language, { maximumFractionDigits: 1 }) + unit;
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className={TILE} data-testid="seo-ai-budget-card">
        <p className="text-lg font-semibold tabular-nums">{budget.data ? short(budget.data.tokensUsedThisMonth) : '—'}</p>
        {budget.isError ? <p className="text-xs text-destructive">{t('admin.seo.budgetError')}</p>
          : <p className="text-xs">{budget.data ? t('admin.seo.budgetOf', { cap: short(budget.data.monthlyTokenCap) }) : t('admin.seo.budgetLoading')}</p>}
      </div>
      <div className={TILE} data-testid="seo-ai-settings-card">
        <p className="truncate text-lg font-semibold">{settings.data ? t(settings.data.externalActive ? 'admin.seo.ai.active' : 'admin.seo.ai.inactive') : '—'}</p>
        {settings.isError ? <p className="text-xs text-destructive">{t('admin.seo.ai.loadError')}</p> : null}
        <p className="text-xs">
          {t('admin.seo.ai.title')} · <Link to={AI_SETTINGS_PATH} className="relative text-primary-text underline after:absolute after:-inset-x-2 after:-inset-y-3.5">{t('admin.seo.ai.settings')}</Link>
        </p>
      </div>
    </div>
  );
}
