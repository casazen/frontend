import { Suspense, lazy, useMemo, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { ContextRouteGuard } from '@/components/auth/context-route-guard';
import { getManifestEntry } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { usePageTitle } from '@/hooks/use-page-title';
import { cn } from '@/lib/utils';
import { AdministrationLine, NotIncludedPill } from './settings-hub-page';
import { NotIncludedPage } from './not-included-page';
import { SETTINGS_PAGES, findSettingsPage, isSettingsSection, type SettingsPageDef } from './settings-catalog';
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

function SettingsSection({ section, page }: { section?: string; page?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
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
  if (!def || !current) return <Navigate to={`${SETTINGS_ROOT}/${sectionId}`} replace />;
  // A work page keeps its own address: its old address in Impostazioni opens it there.
  if (def.workPage) return <Navigate to={current.path} replace />;

  const sectionTitle = t(`settingsCenter.sections.${sectionId}.title`);
  return (
    <SettingsFrame sectionTitle={sectionTitle} pages={pages} current={current} administration={administration} onChoose={(path) => navigate(path)}>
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
  sectionTitle: string;
  pages: SettingsPageView[];
  current?: SettingsPageView;
  administration?: AdministrationLinkView;
  onChoose: (path: string) => void;
  children: ReactNode;
}

/** The common frame of Impostazioni: the way back to the hub, the menu of the section (a select under 1280 px) and the page. */
export function SettingsFrame({ sectionTitle, pages, current, administration, onChoose, children }: SettingsFrameProps) {
  const { t } = useTranslation();
  usePageTitle(current ? `${current.title} · ${sectionTitle}` : sectionTitle);
  return (
    <div className="min-w-0 space-y-4" data-testid="settings-frame">
      <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-foreground hover:underline" to={SETTINGS_ROOT}>
          <ArrowLeft className="size-4" aria-hidden="true" />{t('settingsCenter.title')}
        </Link>
        <ChevronRight className="size-4" aria-hidden="true" />
        <span aria-current={current ? undefined : 'page'}>{sectionTitle}</span>
        {current && <>
          <ChevronRight className="size-4" aria-hidden="true" />
          <span aria-current="page" className="text-foreground">{current.title}</span>
        </>}
      </nav>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label={sectionTitle} className="hidden rounded-xl border bg-card p-2 xl:block" data-testid="settings-section-menu">
          <p className="px-3 py-2 text-sm font-semibold">{sectionTitle}</p>
          <ul>
            {pages.map((item) => (
              <li key={item.def.id}>
                <Link
                  to={item.path}
                  aria-current={current?.def.id === item.def.id ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 flex-col justify-center rounded-lg border-s-2 border-transparent px-3 py-1.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    current?.def.id === item.def.id && 'border-s-primary bg-muted font-semibold',
                  )}
                >
                  <span className="flex items-center gap-2">{item.title}{item.state === 'notIncluded' && <NotIncludedPill />}</span>
                  <span className="text-xs font-normal text-muted-foreground">{item.description}</span>
                </Link>
              </li>
            ))}
          </ul>
          {administration && <div className="mt-1 border-t px-2 pt-2 text-sm"><AdministrationLine sectionId={administration.def.section ?? administration.def.id} link={administration} /></div>}
        </nav>
        <label className="grid gap-1 text-sm font-medium xl:hidden">
          {sectionTitle}
          <select
            className="min-h-11 w-full rounded-lg border bg-card px-3"
            value={current?.path ?? ''}
            onChange={(event) => onChoose(event.target.value)}
            data-testid="settings-section-select"
          >
            {pages.map((item) => <option key={item.def.id} value={item.path}>{item.title}</option>)}
          </select>
        </label>
        {administration && <div className="text-sm xl:hidden"><AdministrationLine sectionId={administration.def.section ?? administration.def.id} link={administration} /></div>}
        <AgencySettingsLayoutContext.Provider value>
          <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 md:p-5" aria-label={current?.title ?? sectionTitle}>
            {children}
          </section>
        </AgencySettingsLayoutContext.Provider>
      </div>
    </div>
  );
}
