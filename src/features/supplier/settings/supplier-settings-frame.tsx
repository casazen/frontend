import { useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { Input } from '@/components/ui/input';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { FROM_DESKTOP_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { usePageTitle } from '@/hooks/use-page-title';
import { cn } from '@/lib/utils';
import { useSupplierPortalScale } from '../lib/portal-scale';
import {
  SUPPLIER_SETTINGS_GROUPS,
  SUPPLIER_SETTINGS_PATH,
  SUPPLIER_SETTINGS_SECTIONS,
  findSupplierSettingsSection,
  searchSupplierSettings,
  type SupplierSettingsSearchable,
  type SupplierSettingsSection,
} from './supplier-settings-sections';

function useSearchables(): SupplierSettingsSearchable[] {
  const { t } = useTranslation();
  return useMemo(
    () =>
      SUPPLIER_SETTINGS_SECTIONS.map((section) => ({
        section,
        title: t(`supplier.settingsFrame.sections.${section.id}.title`),
        summary: t(`supplier.settingsFrame.sections.${section.id}.summary`),
        synonyms: t(`supplier.settingsFrame.sections.${section.id}.synonyms`).split('|').filter(Boolean),
      })),
    [t],
  );
}

function SectionLink({ item, current, hint }: { item: SupplierSettingsSearchable; current: boolean; hint?: string | null }) {
  const { t } = useTranslation();
  return (
    <Link
      to={item.section.path}
      aria-current={current ? 'page' : undefined}
      data-testid={`supplier-settings-link-${item.section.id}`}
      className={cn(
        'flex min-h-11 items-start gap-2 rounded-lg border-s-2 border-transparent px-3 py-2 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        current && 'border-s-primary bg-muted font-semibold',
      )}
    >
      <NavIcon name={item.section.icon} className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block break-words">{item.title}</span>
        <span className="block break-words text-xs font-normal text-muted-foreground">
          {hint ? t('supplier.settingsFrame.search.foundAs', { term: hint }) : item.summary}
        </span>
      </span>
      <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground lg:hidden" aria-hidden="true" />
    </Link>
  );
}

/** The grouped menu of the settings with its search; on a phone it is the page of Impostazioni itself. */
export function SupplierSettingsMenu({ current }: { current?: SupplierSettingsSection }) {
  const { t } = useTranslation();
  const items = useSearchables();
  const [query, setQuery] = useState('');
  const found = searchSupplierSettings(query, items);

  return (
    <nav aria-label={t('supplier.settingsFrame.menu')} className="min-w-0 space-y-2" data-testid="supplier-settings-menu">
      <div className="relative px-1 pt-1">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('supplier.settingsFrame.search.placeholder')}
          aria-label={t('supplier.settingsFrame.search.placeholder')}
          className="min-h-11 pl-9"
          data-testid="supplier-settings-search"
        />
      </div>
      {found ? (
        found.length > 0 ? (
          <ul data-testid="supplier-settings-results">
            {found.map(({ item, synonym }) => (
              <li key={item.section.id}>
                <SectionLink item={item} current={item.section === current} hint={synonym} />
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="px-3 py-2 text-sm text-muted-foreground">{t('supplier.settingsFrame.search.empty')}</p>
        )
      ) : (
        SUPPLIER_SETTINGS_GROUPS.map((group) => (
          <div key={group} className="py-1">
            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(`supplier.settingsFrame.groups.${group}`)}</p>
            <ul>
              {items.filter((item) => item.section.group === group).map((item) => (
                <li key={item.section.id}>
                  <SectionLink item={item} current={item.section === current} />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </nav>
  );
}

function MenuTitle() {
  const { t } = useTranslation();
  usePageTitle(t('nav.supplierSettings'));
  return <h1 className="break-words text-2xl font-semibold tracking-tight">{t('nav.supplierSettings')}</h1>;
}

/**
 * A settings page of the supplier inside the menu of the settings (board 67): «Impostazioni › <gruppo> › <sezione>» and the grouped
 * menu on the left on a computer; on a phone the menu is the page of Impostazioni and a section opens on its own, with the way back.
 * A page that is not a setting is unchanged.
 */
export function SupplierSettingsFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const desktop = useMediaQuery(FROM_DESKTOP_QUERY);
  // The frame wraps every page of the new portal, so it is also where the portal takes the radii of the app.
  useSupplierPortalScale(true);
  const isSettings = pathname.replace(/\/+$/, '') === SUPPLIER_SETTINGS_PATH;
  const current = findSupplierSettingsSection(pathname, params, desktop ? 'risposte' : null);
  if (!current && !isSettings) return <>{children}</>;

  return (
    <div className="min-w-0 space-y-4" data-testid="supplier-settings-frame">
      {!current ? <MenuTitle /> : null}
      {current ? (
        <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-sm font-medium text-foreground hover:underline" to={SUPPLIER_SETTINGS_PATH}>
            <ArrowLeft className="size-4 lg:hidden" aria-hidden="true" />{t('nav.supplierSettings')}
          </Link>
          <ChevronRight className="size-4 max-lg:hidden" aria-hidden="true" />
          <span className="max-lg:hidden">{t(`supplier.settingsFrame.groups.${current.group}`)}</span>
          <ChevronRight className="size-4 max-lg:hidden" aria-hidden="true" />
          <span className="font-medium text-foreground max-lg:hidden">{t(`supplier.settingsFrame.sections.${current.id}.title`)}</span>
        </nav>
      ) : null}
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className={cn('min-w-0 rounded-2xl border bg-card p-2', current && 'max-lg:hidden')}>
          <SupplierSettingsMenu current={current} />
        </div>
        {current ? (
          <AgencySettingsLayoutContext.Provider value>
            <div className="min-w-0">{children}</div>
          </AgencySettingsLayoutContext.Provider>
        ) : null}
      </div>
    </div>
  );
}
