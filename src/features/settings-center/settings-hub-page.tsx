import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronRight, Lock, Search, Shield, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { NavIcon } from '@/components/layout/nav-icon';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Input } from '@/components/ui/input';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SETTINGS_SECTION_ICONS, type SettingsSectionId } from './settings-catalog';
import { searchPropertySheets, searchSettings, useSettingsCenter, type AdministrationLinkView, type SettingsPageView, type SettingsSectionView } from './use-settings-center';
import { useSeePlanPath } from './use-see-plan-path';
import { useSettingsTodo } from './use-settings-todo';
import { WorkOrderLink } from './work-order-link';
import { WorkspaceViewLink } from './workspace-view-link';
import { useProperties } from '@/queries/use-properties';
import { useWorkspace } from '@/hooks/use-workspace';
import type { SheetSectionSlug } from './property-sheet/property-sheet-model';

export function SettingsHubPage() {
  const { t } = useTranslation();
  const center = useSettingsCenter();
  const todo = useSettingsTodo();
  // The house guide is a setting of the guests' stay, but the agency looks for it among the properties too.
  const houseGuide = center.sections.find((section) => section.id === 'guests')?.pages.find((page) => page.def.id === 'guests.house-guide');
  const [query, setQuery] = useState('');
  const searchId = useId();
  const { contexts } = useWorkspace();
  const searching = query.trim().length >= 2;
  const properties = useProperties({ mode: 'short' }, { enabled: searching && contexts.some((item) => item.contextKey === 'short-rent') });
  const results = useMemo(() => {
    const found = searchSettings(query, center, (id: SettingsSectionId) => t(`settingsCenter.sections.${id}.title`), t('settingsCenter.administration.place'));
    const sheets = searchPropertySheets(
      query,
      Array.isArray(properties.data) ? properties.data : [],
      (slug: SheetSectionSlug) => t(`propertySheet.sections.${slug.replace(/-/g, '_')}`),
      found,
      { place: t('settingsCenter.search.propertyPlace'), title: (property, section) => t('settingsCenter.search.propertyTitle', { property, section }) },
    );
    return [...found, ...sheets];
  }, [query, center, t, properties.data]);

  return (
    <div className="min-w-0 space-y-6" data-testid="settings-hub">
      <PageHeader title={t('settingsCenter.title')} description={t('settingsCenter.description')} />

      <search className="relative max-w-2xl">
        <label htmlFor={searchId} className="sr-only">{t('settingsCenter.search.label')}</label>
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape') setQuery(''); }}
          placeholder={t('settingsCenter.search.placeholder')}
          className="min-h-11 ps-9"
          data-testid="settings-search"
          aria-describedby={query ? `${searchId}-count` : undefined}
        />
        {searching && (
          <div className="mt-2 rounded-xl border bg-card p-2 shadow-sm" data-testid="settings-search-results">
            <p id={`${searchId}-count`} className="px-2 py-1 text-xs text-muted-foreground" aria-live="polite">
              {t('settingsCenter.search.count', { count: results.length })}
            </p>
            <ul>
              {results.map((result) => (
                <li key={result.key}>
                  <Link to={result.path} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{result.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[result.place, result.description].filter(Boolean).join(' · ')}
                        {result.matchedSynonym ? ` · ${t('settingsCenter.search.foundAs', { term: result.matchedSynonym })}` : ''}
                      </span>
                    </span>
                    {result.notIncluded && <NotIncludedPill />}
                  </Link>
                </li>
              ))}
            </ul>
            {results.length === 0 && <p className="px-2 py-1 text-sm text-muted-foreground" data-testid="settings-search-empty">{t('settingsCenter.search.empty')}</p>}
          </div>
        )}
      </search>

      {todo.items.length > 0 && (
        <section aria-labelledby={`${searchId}-todo`} className="rounded-xl border border-warning-border bg-warning-soft p-4" data-testid="settings-todo">
          <h2 id={`${searchId}-todo`} className="flex items-center gap-2 text-base font-semibold text-warning-foreground">
            <AlertTriangle aria-hidden="true" className="size-4" />
            {t('settingsCenter.todo.title', { count: todo.items.length })}
          </h2>
          <ul className="mt-2 divide-y divide-warning-border/60">
            {todo.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-foreground">{item.title}</span>
                  <span className="block text-foreground/80">{item.detail}</span>
                </span>
                <Link to={item.to} className="inline-flex min-h-11 items-center font-semibold text-primary-text hover:underline">
                  {item.where}<ChevronRight aria-hidden="true" className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label={t('settingsCenter.sectionsLabel')}>
          {center.sections.map((section) => (
            <li key={section.id} className="flex flex-col rounded-xl border bg-card p-4" data-testid={`settings-section-${section.id}`}>
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text">
                  <NavIcon name={SETTINGS_SECTION_ICONS[section.id]} className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold">
                    {section.pages.length > 0
                      ? <Link to={`${SETTINGS_ROOT}/${section.id}`} className="hover:underline">{section.title}</Link>
                      : section.title}
                  </h2>
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                </div>
              </div>
              <p className="mt-2 text-xs font-medium text-muted-foreground">{t('settingsCenter.wholeAgency')}</p>
              {section.pages.length > 0 && (
                <ul className="mt-2 space-y-0.5">
                  {section.pages.map((page) => (
                    <li key={page.def.id}>
                      <Link to={page.path} className="flex min-h-10 items-center rounded-md px-1 text-sm font-medium text-primary-text hover:underline pointer-coarse:min-h-11">
                        {page.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <SectionExtras section={section} houseGuide={section.id === 'properties' ? houseGuide : undefined} />
            </li>
          ))}
        </ul>

        <section aria-labelledby={`${searchId}-personal`} className="rounded-xl border bg-card p-4" data-testid="settings-personal">
          <h2 id={`${searchId}-personal`} className="flex items-center gap-2 text-base font-semibold">
            <UserRound aria-hidden="true" className="size-4" />{t('settingsCenter.personal.title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('settingsCenter.personal.description')}</p>
          <ul className="mt-3 space-y-1">
            <PersonalLink to={`${SETTINGS_ROOT}/me`} title={t('settingsCenter.personal.profile')} hint={t('settingsCenter.personal.profileHint')} />
            <PersonalLink to={`${SETTINGS_ROOT}/me/notifications`} title={t('settingsCenter.personal.notifications')} hint={t('settingsCenter.personal.notificationsHint')} />
            <li className="px-2 py-2 text-sm">
              <span className="block font-semibold">{t('settingsCenter.personal.language')}</span>
              <span className="block text-muted-foreground">{t('settingsCenter.personal.languageHint')}</span>
            </li>
            <li><WorkspaceViewLink /></li>
            <li><WorkOrderLink /></li>
          </ul>
        </section>
      </div>

      {center.administration.length > 0 && <AdministrationStrip links={center.administration} labelId={`${searchId}-administration`} />}

      {center.notIncluded.length > 0 && (
        <section aria-labelledby={`${searchId}-not-included`} className="rounded-xl border border-dashed bg-card p-4" data-testid="settings-not-included">
          <h2 id={`${searchId}-not-included`} className="text-base font-semibold">
            {t('settingsCenter.notIncluded.title', { count: center.notIncluded.length })}
          </h2>
          <p className="text-sm text-muted-foreground">{t('settingsCenter.notIncluded.onlyAdmins')}</p>
          <ul className="mt-2 divide-y">
            {center.notIncluded.map((page) => <NotIncludedRow key={page.def.id} page={page} />)}
          </ul>
        </section>
      )}
    </div>
  );
}

function PersonalLink({ to, title, hint }: { to: string; title: string; hint: string }) {
  return (
    <li>
      <Link to={to} className="block rounded-lg px-2 py-2 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block font-semibold">{title}</span>
        <span className="block text-muted-foreground">{hint}</span>
      </Link>
    </li>
  );
}

export function NotIncludedPill() {
  const { t } = useTranslation();
  return <StatusPill tone="neutral" icon={Lock} aria-label={t('settingsCenter.notIncluded.aria')}>{t('settingsCenter.notIncluded.badge')}</StatusPill>;
}

export function SectionExtras({ section, houseGuide }: { section: Pick<SettingsSectionView, 'id' | 'administration'>; houseGuide?: SettingsPageView }) {
  if (!section.administration && !houseGuide) return null;
  return (
    <div className="mt-2 space-y-1 text-sm">
      {houseGuide && (
        <Link to={houseGuide.path} className="flex min-h-10 items-center rounded-md px-1 font-medium text-primary-text hover:underline pointer-coarse:min-h-11" data-testid="settings-properties-house-guide">
          {houseGuide.title}
        </Link>
      )}
      {section.administration && <AdministrationLine sectionId={section.id} link={section.administration} />}
    </div>
  );
}

export function AdministrationLine({ sectionId, link }: { sectionId: string; link: AdministrationLinkView }) {
  return (
    <p className="px-1 text-muted-foreground" data-testid={`settings-administration-line-${sectionId}`}>
      <Trans
        i18nKey={`settingsCenter.administration.lines.${link.def.id}`}
        components={{ page: <Link to={link.path} className="font-medium text-primary-text underline-offset-4 hover:underline" /> }}
      />
    </p>
  );
}

function AdministrationStrip({ links, labelId }: { links: AdministrationLinkView[]; labelId: string }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby={labelId} className="rounded-xl border bg-card p-4" data-testid="settings-administration">
      <h2 id={labelId} className="flex items-center gap-2 text-base font-semibold">
        <Shield aria-hidden="true" className="size-4" />{t('settingsCenter.administration.title')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('settingsCenter.administration.description')}</p>
      <ul className="mt-2 grid gap-1 md:grid-cols-2 2xl:grid-cols-3">
        {links.map((link) => (
          <li key={link.def.id}>
            <Link to={link.path} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{link.title}</span>
                <span className="block text-sm text-muted-foreground">{link.description}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NotIncludedRow({ page }: { page: SettingsPageView }) {
  const { t } = useTranslation();
  const seePlan = useSeePlanPath();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
      <Link to={page.path} className="min-w-0 flex-1 hover:underline">
        <span className="block font-semibold">{page.title}</span>
        <span className="block text-muted-foreground">{t(`settingsCenter.sections.${page.def.section}.title`)} · {page.description}</span>
      </Link>
      <NotIncludedPill />
      <Link to={seePlan} className="inline-flex min-h-11 items-center font-semibold text-primary-text hover:underline">
        {t('settingsCenter.notIncluded.seePlan')}
      </Link>
    </li>
  );
}
