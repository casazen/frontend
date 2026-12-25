import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronRight, Lock, Search, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { NavIcon } from '@/components/layout/nav-icon';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Input } from '@/components/ui/input';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SETTINGS_SECTION_ICONS, type SettingsSectionId } from './settings-catalog';
import { searchPropertySheets, searchSettings, useSettingsCenter, type AdministrationLinkView, type SettingsPageView } from './use-settings-center';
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
  const operations = center.sections.find((section) => section.id === 'operations')?.pages;
  const routines = operations?.find((page) => page.def.id === 'operations.agents') ?? operations?.find((page) => page.def.id === 'operations.routines');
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
          className="min-h-12 ps-9"
          data-testid="settings-search"
          aria-describedby={query ? `${searchId}-count` : undefined}
        />
        {searching && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border bg-card p-1.5 shadow-lg" data-testid="settings-search-results">
            <p id={`${searchId}-count`} className="px-3 py-1 text-xs text-muted-foreground" aria-live="polite">
              {t('settingsCenter.search.count', { count: results.length })}
            </p>
            <ul>
              {results.map((result) => (
                <li key={result.key}>
                  <Link to={result.path} className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <IconTile name={resultIcon(result.key)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{result.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[result.place, result.description].filter(Boolean).join(' · ')}
                        {result.matchedSynonym ? ` · ${t('settingsCenter.search.foundAs', { term: result.matchedSynonym })}` : ''}
                      </span>
                    </span>
                    {result.notIncluded && <NotIncludedPill />}
                  </Link>
                </li>
              ))}
            </ul>
            {results.length === 0 && <p className="px-3 py-1 text-sm text-muted-foreground" data-testid="settings-search-empty">{t('settingsCenter.search.empty')}</p>}
          </div>
        )}
      </search>

      {todo.items.length > 0 && (
        <section aria-labelledby={`${searchId}-todo`} className="rounded-xl border border-warning-border bg-warning-soft p-4" data-testid="settings-todo">
          <h2 id={`${searchId}-todo`} className="flex items-center gap-3 text-base font-semibold text-warning-foreground">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-md border border-warning-border bg-card"><AlertTriangle className="size-4" /></span>
            {t('settingsCenter.todo.title', { count: todo.items.length })}
          </h2>
          <ul className="mt-3 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {todo.items.map((item) => (
              <li key={item.id} className="flex min-w-0 flex-col gap-1 rounded-lg border border-warning-border bg-card px-3 py-2.5 text-sm">
                <span className="font-semibold text-foreground">{item.title}</span>
                <span className="text-muted-foreground">{item.detail}</span>
                <Link to={item.to} className="mt-auto inline-flex items-center self-start py-1 text-primary-text underline underline-offset-4 pointer-coarse:min-h-11">{item.where}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18.75rem]">
        <div className="min-w-0 space-y-5">
          <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3" aria-label={t('settingsCenter.sectionsLabel')}>
            {center.sections.map((section) => (
              <li key={section.id} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4" data-testid={`settings-section-${section.id}`}>
                <div className="flex items-center gap-2.5">
                  <IconTile name={SETTINGS_SECTION_ICONS[section.id]} />
                  <h2 className="min-w-0 text-base font-semibold leading-snug">
                    {section.pages.length > 0
                      ? <Link to={`${SETTINGS_ROOT}/${section.id}`} className="hover:underline">{section.title}</Link>
                      : section.title}
                  </h2>
                </div>
                <p className="text-xs text-foreground/80">{t('settingsCenter.wholeAgency')}</p>
                <p className="text-sm text-muted-foreground">{section.description}</p>
                <ul className="mt-1 divide-y border-t">
                  {section.id === 'properties' && houseGuide && (
                    <SectionRow to={houseGuide.path} title={t('settingsCenter.houseGuidePerProperty')} testId="settings-properties-house-guide" />
                  )}
                  {section.id === 'communication' && routines && (
                    <SectionRow to={routines.path} title={t('settingsCenter.automaticMessages')} testId="settings-communication-automatic-messages" />
                  )}
                  {section.pages.map((page) => <SectionRow key={page.def.id} to={page.path} title={page.title} />)}
                </ul>
                {section.administration && <div className="pt-1 text-sm"><AdministrationLine sectionId={section.id} link={section.administration} /></div>}
              </li>
            ))}
          </ul>
          {center.administration.length > 0 && <AdministrationStrip links={center.administration} labelId={`${searchId}-administration`} />}
          {center.notIncluded.length > 0 && (
            <section aria-labelledby={`${searchId}-not-included`} className="rounded-lg border border-dashed border-input" data-testid="settings-not-included">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3.5">
                <h2 id={`${searchId}-not-included`} className="flex items-center gap-2.5 text-base font-semibold">
                  <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-muted"><Lock className="size-4" /></span>
                  {t('settingsCenter.notIncluded.title', { count: center.notIncluded.length })}
                </h2>
                <p className="text-xs text-muted-foreground">{t('settingsCenter.notIncluded.onlyAdmins')}</p>
              </div>
              <ul className="divide-y px-4">
                {center.notIncluded.map((page) => <NotIncludedRow key={page.def.id} page={page} />)}
              </ul>
            </section>
          )}
        </div>

        <section aria-labelledby={`${searchId}-personal`} className="overflow-hidden rounded-lg border bg-card" data-testid="settings-personal">
          <h2 id={`${searchId}-personal`} className="flex items-center gap-2.5 bg-muted px-4 py-3.5 text-base font-semibold">
            <UserRound aria-hidden="true" className="size-4" />{t('settingsCenter.personal.title')}
          </h2>
          <p className="px-4 pb-1.5 pt-3 text-xs text-muted-foreground">{t('settingsCenter.personal.description')}</p>
          <ul className="divide-y border-t">
            <PersonalLink to={`${SETTINGS_ROOT}/me`} title={t('settingsCenter.personal.profile')} hint={t('settingsCenter.personal.profileHint')} />
            <PersonalLink to={`${SETTINGS_ROOT}/me/notifications`} title={t('settingsCenter.personal.notifications')} hint={t('settingsCenter.personal.notificationsHint')} />
            <li className="px-4 py-2.5 text-sm">
              <span className="block font-semibold">{t('settingsCenter.personal.language')}</span>
              <span className="block text-xs text-muted-foreground">{t('settingsCenter.personal.languageHint')}</span>
            </li>
            <li><WorkspaceViewLink /></li>
            <li><WorkOrderLink /></li>
          </ul>
        </section>
      </div>
    </div>
  );
}

function IconTile({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text">
      <NavIcon name={name} className="size-4" />
    </span>
  );
}

function resultIcon(key: string): string {
  const [section] = key.split('.');
  if (section === 'administration') return 'Shield';
  return SETTINGS_SECTION_ICONS[section as SettingsSectionId] ?? 'Home';
}

function SectionRow({ to, title, testId }: { to: string; title: string; testId?: string }) {
  return (
    <li>
      <Link to={to} className="group flex min-h-9 items-center justify-between gap-2 py-1.5 text-sm hover:text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11" data-testid={testId}>
        {title}
        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function PersonalLink({ to, title, hint }: { to: string; title: string; hint: string }) {
  return (
    <li>
      <Link to={to} className="block px-4 py-2.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </Link>
    </li>
  );
}

export function NotIncludedPill() {
  const { t } = useTranslation();
  return <StatusPill tone="neutral" icon={Lock} aria-label={t('settingsCenter.notIncluded.aria')}>{t('settingsCenter.notIncluded.badge')}</StatusPill>;
}

export function AdministrationLine({ sectionId, link }: { sectionId: string; link: AdministrationLinkView }) {
  return (
    <p className="px-1 text-muted-foreground" data-testid={`settings-administration-line-${sectionId}`}>
      <Trans
        i18nKey={`settingsCenter.administration.lines.${link.def.id}`}
        components={{ page: <Link to={link.path} className="text-primary-text underline underline-offset-4" /> }}
      />
    </p>
  );
}

function AdministrationStrip({ links, labelId }: { links: AdministrationLinkView[]; labelId: string }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby={labelId} className="rounded-lg border border-s-4 border-s-(--ametista-600) bg-card p-4 text-sm" data-testid="settings-administration">
      <h2 id={labelId} className="text-sm font-semibold">{t('settingsCenter.administration.title')}</h2>
      <p className="mt-1 text-muted-foreground">{t('settingsCenter.administration.description')}</p>
      <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
        {links.map((link) => (
          <li key={link.def.id}>
            <Link to={link.path} title={link.description} className="inline-flex items-center py-1 text-primary-text underline underline-offset-4 pointer-coarse:min-h-11">{link.title}</Link>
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
