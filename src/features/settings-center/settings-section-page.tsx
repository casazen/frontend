import { Suspense, lazy, useMemo, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { ContextRouteGuard } from '@/components/auth/context-route-guard';
import { getManifestEntry, isEntryReplaced } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { SettingsPageHeadingContext } from '@/contexts/settings-page-heading-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { usePageTitle } from '@/hooks/use-page-title';
import { PhoneTitleBar } from '@/components/layout/phone-title-bar';
import { usePhoneTitleBar } from '@/components/layout/use-phone-title-bar';
import { cn } from '@/lib/utils';
import { AdministrationLine, NotIncludedPill } from './settings-hub-page';
import { NotIncludedPage } from './not-included-page';
import { SETTINGS_PAGES, findSettingsPage, isSettingsSection, settingsPageKeys, type SettingsPageDef, type SettingsSectionId } from './settings-catalog';
import { useSettingsCenter, type AdministrationLinkView, type SettingsPageView } from './use-settings-center';

const LAZY_PAGES: Record<string, LazyExoticComponent<ComponentType>> = Object.fromEntries(
  SETTINGS_PAGES.flatMap((def) => {
    const loader = def.render ?? (def.source ? getManifestEntry(def.source)?.component : undefined);
    return loader ? [[def.id, lazy(loader)]] : [];
  }),
);

export function SettingsSectionPage() {
  const { section, page } = useParams<{ section: string; page?: string }>();
  return <SettingsSection section={section} page={page} />;
}

export function PropertyGroupsSettingsPage() {
  return <SettingsSection section="properties" page="groups" />;
}

export function PropertyDefaultsSettingsPage() {
  return <SettingsSection section="properties" page="defaults" />;
}

export function PropertyBulkSettingsPage() {
  return <SettingsSection section="properties" page="bulk" />;
}

function SettingsSection({ section, page }: { section?: string; page?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const { flags } = useFeatureFlags();
  const center = useSettingsCenter();
  const sectionId = isSettingsSection(section) ? section : undefined;
  const pages = useMemo(() => {
    if (!sectionId) return [];
    const open = center.sections.find((item) => item.id === sectionId)?.pages ?? [];
    return [...open, ...center.notIncluded.filter((item) => item.def.section === sectionId)];
  }, [center, sectionId]);
  const def = findSettingsPage(section, page);
  const current = def ? pages.find((item) => item.def.id === def.id) : undefined;
  const administration = center.sections.find((item) => item.id === sectionId)?.administration;

  if (!sectionId) return <Navigate to={SETTINGS_ROOT} replace />;
  // A page of the section that has no root page opens its first page; a page the user cannot see is not there.
  if (!page && !current) {
    return pages.length ? <Navigate to={pages[0].path} replace /> : <Navigate to={SETTINGS_ROOT} replace />;
  }
  const source = def?.source ? getManifestEntry(def.source) : undefined;
  if (source?.replacedBy && isEntryReplaced(source, flags)) {
    return <Navigate to={{ pathname: source.replacedBy.path, search }} state={state as unknown} replace />;
  }
  if (!def || !current) return <Navigate to={`${SETTINGS_ROOT}/${sectionId}`} replace />;
  // A work page keeps its own address: its old address in Impostazioni opens it there.
  if (def.workPage) return <Navigate to={current.path} replace />;

  const sectionTitle = t(`settingsCenter.sections.${sectionId}.title`);
  return (
    <SettingsFrame sectionId={sectionId} sectionTitle={sectionTitle} pages={pages} current={current} administration={administration} onChoose={(path) => navigate(path)}>
      {current.state === 'notIncluded' ? <NotIncludedPage page={current} /> : <SettingsPageBody def={def} />}
    </SettingsFrame>
  );
}

function SettingsPageBody({ def }: { def: SettingsPageDef }) {
  const Component = LAZY_PAGES[def.id];
  const entry = def.source ? getManifestEntry(def.source) : undefined;
  if (!Component) return null;
  const body = (
    <Suspense fallback={<LoadingScreen className="h-auto flex-1" />}>
      <Component />
    </Suspense>
  );
  if (!entry) return body;
  return (
    <ContextRouteGuard
      contextKey={entry.context}
      requiredPermissions={entry.requiredPermissions}
      permissionMode={entry.permissionMode}
      featureFlag={entry.featureFlag}
      adminOnly={entry.adminOnly}
    >
      {body}
    </ContextRouteGuard>
  );
}

interface SettingsFrameProps {
  sectionId: SettingsSectionId;
  sectionTitle: string;
  pages: SettingsPageView[];
  current?: SettingsPageView;
  sectionPath?: string;
  administration?: AdministrationLinkView;
  onChoose: (path: string) => void;
  children: ReactNode;
}

/** The common frame of Impostazioni: the way back to the hub, the menu of the section (a select under 1280 px), the title and the page. */
export function SettingsFrame({ sectionId, sectionTitle, pages, current, administration, onChoose, children }: SettingsFrameProps) {
  const { t } = useTranslation();
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const heading = useMemo(() => ({ aside }), [aside]);
  const phoneBar = usePhoneTitleBar();
  usePageTitle(current ? `${current.title} · ${sectionTitle}` : sectionTitle);
  return (
    <div className="min-w-0 space-y-4" data-testid="settings-frame">
      {phoneBar && current ? (
        <PhoneTitleBar
          bar={phoneBar}
          title={current.title}
          back={{ to: SETTINGS_ROOT, label: t('pageHeader.backTo', { name: t('settingsCenter.title') }) }}
        />
      ) : null}
      {!phoneBar && <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link className="inline-flex min-h-11 items-center gap-1 rounded-sm underline underline-offset-4 hover:text-foreground" to={SETTINGS_ROOT}>
          <ChevronLeft className="size-4" aria-hidden="true" />{t('settingsCenter.title')}
        </Link>
        <span aria-hidden="true">›</span>
        {current
          ? <Link className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 hover:text-foreground" to={`${SETTINGS_ROOT}/${sectionId}`}>{sectionTitle}</Link>
          : <span aria-current="page">{sectionTitle}</span>}
        {current && <>
          <span aria-hidden="true">›</span>
          <span aria-current="page" className="font-medium text-foreground">{current.title}</span>
        </>}
      </nav>}
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[16.25rem_minmax(0,60rem)] xl:gap-6">
        <nav aria-label={sectionTitle} className="hidden rounded-[10px] border bg-card p-2 xl:block" data-testid="settings-section-menu">
          <p className="px-2.5 pb-1.5 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{sectionTitle}</p>
          <ul className="space-y-0.5">
            {pages.map((item) => {
              const active = current?.def.id === item.def.id;
              return (
                <li key={item.def.id}>
                  <Link
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 flex-wrap items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active && 'bg-primary-soft font-semibold text-primary-text shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-primary-soft',
                    )}
                  >
                    {item.title}{item.state === 'notIncluded' && <NotIncludedPill />}
                  </Link>
                </li>
              );
            })}
          </ul>
          {administration && <div className="mt-1.5 border-t px-1.5 pt-2 text-xs leading-relaxed"><AdministrationLine sectionId={administration.def.section ?? administration.def.id} link={administration} /></div>}
          <div className="mt-1.5 border-t pt-1.5">
            <Link to={SETTINGS_ROOT} className="flex min-h-11 items-center gap-2 rounded-md px-2.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronLeft className="size-4" aria-hidden="true" />{t('settingsCenter.allSettings')}
            </Link>
          </div>
        </nav>
        {!phoneBar && <label className="grid gap-1 text-sm font-medium xl:hidden">
          {sectionTitle}
          <select
            className="min-h-11 w-full rounded-lg border bg-card px-3"
            value={current?.path ?? ''}
            onChange={(event) => onChoose(event.target.value)}
            data-testid="settings-section-select"
          >
            {pages.map((item) => <option key={item.def.id} value={item.path}>{item.title}</option>)}
          </select>
        </label>}
        {administration && <div className="text-sm xl:hidden"><AdministrationLine sectionId={administration.def.section ?? administration.def.id} link={administration} /></div>}
        <AgencySettingsLayoutContext.Provider value>
          <SettingsPageHeadingContext.Provider value={heading}>
            <section className="settings-page min-w-0 space-y-5" aria-label={current?.title ?? sectionTitle}>
              {phoneBar && current && !current.def.hideIntro ? <p className="workspace-description">{t(settingsPageKeys(current.def).introKey)}</p> : null}
              {current && !phoneBar && (
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3" data-testid="settings-page-heading">
                  <div className="min-w-0 grow basis-56">
                    <h1 className="workspace-title settings-page-title">{t(settingsPageKeys(current.def).headingKey)}</h1>
                    {!current.def.hideIntro && <p className="workspace-description">{t(settingsPageKeys(current.def).introKey)}</p>}
                  </div>
                  <div ref={setAside} className="flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden" />
                </div>
              )}
              {children}
            </section>
          </SettingsPageHeadingContext.Provider>
        </AgencySettingsLayoutContext.Provider>
      </div>
    </div>
  );
}
