import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronRight, Lock, Search, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { NavIcon } from '@/components/layout/nav-icon';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Input } from '@/components/ui/input';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SETTINGS_SECTION_ICONS, type SettingsSectionId } from './settings-catalog';
import { searchSettings, useSettingsCenter, type SettingsPageView } from './use-settings-center';
import { useSettingsTodo } from './use-settings-todo';
import { WorkspaceViewLink } from './workspace-view-link';

export function SettingsHubPage() {
  const { t } = useTranslation();
  const center = useSettingsCenter();
  const todo = useSettingsTodo();
  const [query, setQuery] = useState('');
  const searchId = useId();
  const results = useMemo(
    () => searchSettings(query, center, (id: SettingsSectionId) => t(`settingsCenter.sections.${id}.title`)),
    [query, center, t],
  );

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
        {query.trim().length >= 2 && (
          <div className="mt-2 rounded-xl border bg-card p-2 shadow-sm" data-testid="settings-search-results">
            <p id={`${searchId}-count`} className="px-2 py-1 text-xs text-muted-foreground" aria-live="polite">
              {t('settingsCenter.search.count', { count: results.length })}
            </p>
            <ul>
              {results.map(({ page, sectionTitle: section, matchedSynonym }) => (
                <li key={page.def.id}>
                  <Link to={page.path} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{page.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {section} · {page.description}
                        {matchedSynonym ? ` · ${t('settingsCenter.search.foundAs', { term: matchedSynonym })}` : ''}
                      </span>
                    </span>
                    {page.state === 'notIncluded' && <NotIncludedPill />}
                  </Link>
                </li>
              ))}
            </ul>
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
                    <Link to={`${SETTINGS_ROOT}/${section.id}`} className="hover:underline">{section.title}</Link>
                  </h2>
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                </div>
              </div>
              <p className="mt-2 text-xs font-medium text-muted-foreground">{t('settingsCenter.wholeAgency')}</p>
              <ul className="mt-2 space-y-0.5">
                {section.pages.map((page) => (
                  <li key={page.def.id}>
                    <Link to={page.path} className="flex min-h-10 items-center rounded-md px-1 text-sm font-medium text-primary-text hover:underline pointer-coarse:min-h-11">
                      {page.title}
                    </Link>
                  </li>
                ))}
              </ul>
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
          </ul>
        </section>
      </div>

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

function NotIncludedRow({ page }: { page: SettingsPageView }) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
      <Link to={page.path} className="min-w-0 flex-1 hover:underline">
        <span className="block font-semibold">{page.title}</span>
        <span className="block text-muted-foreground">{t(`settingsCenter.sections.${page.def.section}.title`)} · {page.description}</span>
      </Link>
      <NotIncludedPill />
      <Link to={`${SETTINGS_ROOT}/subscription`} className="inline-flex min-h-11 items-center font-semibold text-primary-text hover:underline">
        {t('settingsCenter.notIncluded.seePlan')}
      </Link>
    </li>
  );
}
