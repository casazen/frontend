import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Pencil, PenLine, Sparkles, Trash2 } from 'lucide-react';
import { TEMPLATE_LANGUAGES, TEMPLATE_THEMES, type MarketingTemplate, type TemplateLanguage, type TemplateTheme } from '@/api/marketing-templates.api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { CARD_LIFT } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useMarketingTemplates } from '@/queries/marketing-templates';
import { marketingErrorText } from '../marketing-error';
import { ToneTile } from '../tone-tile';
import { THEME_LOOK, currentMonth, inSeason, orderTemplates } from './template-model';

type Tab = 'preset' | 'mine';
type ThemeFilter = TemplateTheme | 'all';

const THEME_FILTERS: readonly ThemeFilter[] = ['all', ...TEMPLATE_THEMES];

export interface TemplateManageActions {
  onCreate: (language: TemplateLanguage, mode: 'ai' | 'manual') => void;
  onEdit: (template: MarketingTemplate) => void;
  onDuplicate: (template: MarketingTemplate) => void;
  onDelete: (template: MarketingTemplate) => void;
}

interface TemplateCardProps {
  template: MarketingTemplate;
  suggested: boolean;
  seasonal: boolean;
  selected: boolean;
  onUse: () => void;
  manage?: TemplateManageActions;
}

function TemplateCard({ template, suggested, seasonal, selected, onUse, manage }: TemplateCardProps) {
  const { t } = useTranslation();
  const look = THEME_LOOK[template.theme] ?? THEME_LOOK.news;
  return (
    <article
      className={cn('flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4', CARD_LIFT, selected && 'ring-2 ring-primary')}
      data-testid={`template-card-${template.key}`}
    >
      <div className="flex items-start justify-between gap-2">
        <ToneTile icon={look.icon} tone={look.tone} />
        <span className="flex flex-wrap justify-end gap-1">
          {suggested ? <Badge variant="success">{t('marketingTemplates.gallery.suggested')}</Badge> : null}
          {seasonal ? <Badge variant="warning">{t('marketingTemplates.gallery.inSeason')}</Badge> : null}
          {template.kind === 'org' && template.source === 'ai' ? <Badge variant="secondary">{t('marketingTemplates.gallery.aiMade')}</Badge> : null}
        </span>
      </div>
      <div className="min-w-0 space-y-1">
        <h4 className="break-words font-semibold leading-snug">{template.name}</h4>
        {template.description ? <p className="text-sm text-foreground/75">{template.description}</p> : null}
        <p className="break-words text-sm italic text-foreground/70">{template.content.subject}</p>
      </div>
      {template.inputs.length > 0 ? (
        <p className="text-xs text-foreground/65">
          {t('marketingTemplates.gallery.asks', { fields: template.inputs.map((input) => t(`marketingTemplates.inputs.${input}.label`)).join(', ') })}
        </p>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <Button type="button" size="sm" onClick={onUse} data-testid={`template-use-${template.key}`}>
          {t('marketingTemplates.gallery.use')}
        </Button>
        {manage && template.kind === 'org' ? (
          <>
            <Button type="button" size="sm" variant="ghost" onClick={() => manage.onEdit(template)} data-testid={`template-edit-${template.key}`}>
              <Pencil aria-hidden="true" className="size-4" />
              {t('marketingTemplates.gallery.edit')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => manage.onDelete(template)}
              aria-label={t('marketingTemplates.gallery.deleteNamed', { name: template.name })}
              data-testid={`template-delete-${template.key}`}
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </>
        ) : null}
        {manage ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => manage.onDuplicate(template)} data-testid={`template-duplicate-${template.key}`}>
            <Copy aria-hidden="true" className="size-4" />
            {t('marketingTemplates.gallery.duplicate')}
          </Button>
        ) : null}
      </div>
    </article>
  );
}

interface TemplateGalleryProps {
  language: TemplateLanguage | undefined;
  onLanguageChange: (language: TemplateLanguage) => void;
  onUse: (template: MarketingTemplate) => void;
  suggested?: readonly string[];
  selectedKey?: string | null;
  manage?: TemplateManageActions;
}

export function TemplateGallery({ language, onLanguageChange, onUse, suggested = [], selectedKey, manage }: TemplateGalleryProps) {
  const { aiAccess } = useFeatureFlags();
  const { t } = useTranslation();
  const list = useMarketingTemplates(language);
  const [tab, setTab] = useState<Tab>('preset');
  const [theme, setTheme] = useState<ThemeFilter>('all');
  const month = currentMonth();
  const shown = list.data?.language ?? language ?? 'it';
  const canManage = manage !== undefined && list.data?.canEdit === true;

  const templates = orderTemplates(
    (list.data?.templates ?? []).filter((item) => item.kind === (tab === 'preset' ? 'preset' : 'org') && (theme === 'all' || item.theme === theme)),
    suggested,
    month,
  );

  return (
    <div className="space-y-4" data-testid="template-gallery">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t('marketingTemplates.gallery.tabsLabel')}
          value={tab}
          onValueChange={setTab}
          options={[
            { value: 'preset', label: t('marketingTemplates.gallery.tabs.preset'), testId: 'template-tab-preset' },
            { value: 'mine', label: t('marketingTemplates.gallery.tabs.mine'), testId: 'template-tab-mine' },
          ]}
        />
        <Segmented
          label={t('marketingTemplates.gallery.language')}
          value={shown}
          onValueChange={onLanguageChange}
          options={TEMPLATE_LANGUAGES.map((value) => ({ value, label: t(`marketingTemplates.languages.${value}`), testId: `template-language-${value}` }))}
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('marketingTemplates.gallery.themesLabel')}>
        {THEME_FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={theme === value}
            onClick={() => setTheme(value)}
            className={cn(
              'min-h-9 rounded-full px-3.5 text-sm font-medium ring-1 ring-inset ring-border pointer-coarse:min-h-11',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              theme === value ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
            )}
            data-testid={`template-theme-${value}`}
          >
            {t(`marketingTemplates.themes.${value}`)}
          </button>
        ))}
      </div>

      {tab === 'mine' && canManage ? (
        <div className="flex flex-wrap gap-2">
          {aiAccess !== false && <Button type="button" onClick={() => manage.onCreate(shown, 'ai')} data-testid="template-create-ai">
            <Sparkles aria-hidden="true" className="size-4" />
            {t('marketingTemplates.gallery.createAi')}
          </Button>}
          <Button type="button" variant="outline" onClick={() => manage.onCreate(shown, 'manual')} data-testid="template-create-manual">
            <PenLine aria-hidden="true" className="size-4" />
            {t('marketingTemplates.gallery.createManual')}
          </Button>
        </div>
      ) : null}

      {list.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : null}
      {list.isError ? <Alert variant="danger">{marketingErrorText(list.error, t, t('marketingTemplates.gallery.loadError'))}</Alert> : null}
      {list.data && templates.length === 0 ? (
        <p className="rounded-2xl bg-muted/50 p-4 text-sm text-foreground/75" data-testid="template-empty">
          {t(tab === 'mine' ? 'marketingTemplates.gallery.mineEmpty' : 'marketingTemplates.gallery.empty')}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((template) => (
          <TemplateCard
            key={template.key}
            template={template}
            suggested={suggested.includes(template.key)}
            seasonal={inSeason(template, month)}
            selected={selectedKey === template.key}
            onUse={() => onUse(template)}
            manage={canManage ? manage : undefined}
          />
        ))}
      </div>
    </div>
  );
}
