import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { Plus, type LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/components/shared/back-link';
import { Button } from '@/components/ui/button';
import { getArea } from '@/config/areas';
import { getDefaultRoute, getManifestEntry } from '@/config/route-manifest';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { SettingsPageHeadingContext } from '@/contexts/settings-page-heading-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { usePageTitle } from '@/hooks/use-page-title';
import { getManifestCrumbs, type PageCrumb } from '@/lib/page-crumbs';
import { withListReturn } from '@/lib/list-return';
import { cn } from '@/lib/utils';
import { useAppShell } from './app-shell-context';
import { NavSectionTabs } from './nav-section-tabs';
import { NavIcon } from './nav-icon';
import { PageCrumbs } from './page-crumbs';
import {
  PageHeaderMenu,
  PageHeaderSheet,
  PageHeaderPrimary,
  type MobilePrimaryMode,
  type PageHeaderAction,
  type PageHeaderMenuItem,
} from './page-header-actions';
import { PhoneTitleBar } from './phone-title-bar';
import { isBookingFlow, isPropertiesSection } from './properties-section';
import { usePhoneTitleBar } from './use-phone-title-bar';

/** «…» as small as the buttons beside it; on a phone it goes up beside the link back, out of the card of the title. */
const HEAD_CARD_MENU = 'md:h-9! md:w-9! md:bg-card max-md:absolute max-md:right-0 max-md:top-0 max-md:border-0 max-md:bg-transparent';

interface PageHeaderProps {
  title: string;
  titleAside?: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Hidden from screen readers: the title already names what the picture shows. */
  media?: React.ReactNode;
  status?: React.ReactNode;
  action?: React.ReactNode;
  crumbs?: PageCrumb[] | 'auto';
  primary?: PageHeaderAction;
  secondary?: PageHeaderMenuItem[];
  mobilePrimary?: MobilePrimaryMode;
  /** Off where the page itself leads to the other pages of its section. */
  sectionTabs?: boolean;
  /** On a phone in the staff console the title is in the top bar: the icon buttons that go next to it, instead of `action`. */
  phoneActions?: React.ReactNode;
  sectionCounts?: Readonly<Record<string, number | undefined>>;
}

/**
 * Title, description and, on the right, the controls of the page. Every page that has one sets the title of the tab
 * (`usePageTitle`).
 *
 * It has to fit a phone whatever the font of the machine: the text block can shrink (`min-w-0`) and a word longer than the
 * screen breaks, and the controls go under the text when they would leave it less than 14rem, instead of pushing out of the
 * screen (a select or two buttons made the whole page scroll sideways at 360-390 px with a font wider than Segoe UI, as the
 * Linux machines of the CI have). With room enough nothing changes: text on the left, controls on the right.
 *
 * Without the props of UI-05 (`crumbs`, `primary`, `secondary`) it is the head every page has, in the same markup, so that
 * the 64 pages that use it are unchanged. With them it becomes the head of the new interface: breadcrumb on a computer and
 * link back on a phone, the primary action next to the title (fixed above the bottom bar on a phone), the others in "⋯".
 *
 * A page that belongs to a section of the menu (Prenotazioni · Ospiti · Recensioni, Incassi · Ricavi · Report…) gets the tabs of the
 * section right under its head (`NavSectionTabs`): the page does not have to ask for them, and a page that is in no section is
 * unchanged.
 */
export function PageHeader(props: PageHeaderProps) {
  const settingsHeading = useContext(SettingsPageHeadingContext);
  if (settingsHeading) {
    return settingsHeading.aside ? createPortal(<SettingsHeadingAside {...props} />, settingsHeading.aside) : null;
  }
  return <PageHeading {...props} />;
}

function SettingsHeadingAside({ titleAside, status, action, primary, secondary }: PageHeaderProps) {
  return (
    <>
      {titleAside}
      {status}
      {action}
      {secondary?.length ? <PageHeaderMenu items={secondary} /> : null}
      {primary ? <PageHeaderPrimary action={primary} mode="none" /> : null}
    </>
  );
}

function PageHeading({ title, titleAside, description, icon, media, status, action, crumbs, primary, secondary, mobilePrimary, sectionTabs = true, sectionCounts, phoneActions }: PageHeaderProps) {
  usePageTitle(title);
  const shell = useAppShell();

  if (!shell && !icon && !media && !titleAside && crumbs === undefined && primary === undefined && !secondary?.length) {
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0 grow basis-56">
            <h1 className="break-words text-3xl font-semibold tracking-tight text-balance">{title}</h1>
            {status ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                {status}
                {description ? <p className="text-muted-foreground break-words">{description}</p> : null}
              </div>
            ) : description ? (
              <p className="text-muted-foreground mt-2 break-words">{description}</p>
            ) : null}
          </div>
          {action && <div className="min-w-0 max-w-full">{action}</div>}
        </div>
        <NavSectionTabs />
      </>
    );
  }

  return (
    <>
      <PageHeaderWithTrail
        title={title}
        titleAside={titleAside}
        description={description}
        icon={icon}
        media={media}
        status={status}
        action={action}
        crumbs={crumbs ?? (shell ? 'auto' : undefined)}
        primary={primary}
        secondary={secondary}
        mobilePrimary={mobilePrimary}
        phoneActions={phoneActions}
      />
      {sectionTabs ? <NavSectionTabs pathCounts={sectionCounts} /> : null}
    </>
  );
}

const STAFF_SETTINGS_PATH = '/app/admin/settings';
const STAFF_BACK_TO_HOME: ReadonlySet<string> = new Set([STAFF_SETTINGS_PATH, '/app/admin/help']);

function StaffPhonePrimary({ action }: { action: PageHeaderAction }) {
  const Icon = action.icon ?? Plus;
  const className = 'size-11 shrink-0';
  return action.to ? (
    <Button asChild variant="ghost" size="icon" className={className}>
      <Link to={action.to} aria-label={action.label}><Icon className="size-5" aria-hidden="true" /></Link>
    </Button>
  ) : (
    <Button type="button" variant="ghost" size="icon" className={className} aria-label={action.label} onClick={action.onClick} disabled={action.disabled}>
      <Icon className="size-5" aria-hidden="true" />
    </Button>
  );
}

function PageHeaderWithTrail({ title, titleAside, description: text, icon: Icon, media, status, action, crumbs, primary, secondary, mobilePrimary = 'bar', phoneActions }: PageHeaderProps) {
  const { t } = useTranslation();
  const shell = useAppShell();
  const { pathname } = useLocation();
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  const phoneBar = usePhoneTitleBar();

  const agencyLayout = useContext(AgencySettingsLayoutContext);
  let trail: PageCrumb[] = [];
  if (crumbs === 'auto') {
    if (shell) {
      trail = getManifestCrumbs({
        contextKey: shell.contextKey,
        pathname,
        current: title,
        t,
        hasPermission: workspace?.hasPermission,
        features: flags,
      });
    }
  } else if (crumbs) {
    trail = crumbs;
  }

  const staff = shell?.contextKey === 'admin';
  const properties = shell !== null && isPropertiesSection(pathname);
  const area: PageCrumb | null = shell && !properties
    ? { label: t(getArea(shell.contextKey).nameKey), to: getDefaultRoute(shell.contextKey) }
    : null;
  // The staff boards start the trail from the page above, inside the settings too: the menu already says «Console staff».
  const staffTrail = staff && Array.isArray(crumbs);
  const items = staffTrail ? trail : agencyLayout || trail.length === 0 ? [] : area ? [area, ...trail] : trail;
  const back = items
    .slice(0, -1)
    .reverse()
    .find((item) => item.to);

  if (phoneBar && staff) {
    const parent = Array.isArray(crumbs) ? crumbs.slice(0, -1).reverse().find((item) => item.to)?.to : agencyLayout ? STAFF_SETTINGS_PATH : STAFF_BACK_TO_HOME.has(pathname) ? '/app/admin' : undefined;
    return (
      <>
        <PhoneTitleBar
          bar={phoneBar}
          title={title}
          back={parent}
          actions={<>{phoneActions}{primary ? <StaffPhonePrimary action={primary} /> : null}{secondary?.length ? <PageHeaderMenu items={secondary} /> : null}</>}
        />
        {status || (action && !phoneActions) ? (
          <div className="flex flex-wrap items-center gap-2" data-testid="page-header">
            {status}
            {phoneActions ? null : action}
          </div>
        ) : null}
      </>
    );
  }

  const titleInBar = phoneBar !== null;
  const description = titleInBar && isBookingFlow(pathname) ? undefined : text;
  const hasActions = Boolean(action) || Boolean(secondary?.length) || primary !== undefined;

  return (
    <div className={cn('workspace-page-heading flex flex-col gap-2', properties && 'md:gap-5', titleInBar && !titleAside && !description && !status && 'contents', titleAside && 'max-md:relative max-md:gap-1')} data-testid="page-header">
      {phoneBar ? (
        <PhoneTitleBar
          bar={phoneBar}
          title={title}
          back={back?.to ? { to: withListReturn(back.to), label: t('pageHeader.backTo', { name: back.label }) } : undefined}
          actions={<>{phoneActions}{secondary?.length ? <PageHeaderSheet items={secondary} /> : null}</>}
        />
      ) : null}
      {items.length > 0 && (
        <div className="hidden items-center gap-2 md:flex">
          {shell && !Icon && !media && !staffTrail && !properties && (
            <span className="cz-icon-tile workspace-page-icon" aria-hidden="true">
              <NavIcon name={getManifestEntry(pathname)?.icon ?? getArea(shell.contextKey).icon} className="size-4" />
            </span>
          )}
          <PageCrumbs items={items} underlined={properties} />
        </div>
      )}
      {back?.to && !titleInBar ? <BackLink to={back.to} label={back.label} /> : null}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-x-4 gap-y-3',
          titleAside && 'md:items-end max-md:flex-col max-md:items-stretch max-md:gap-1 max-md:rounded-[10px] max-md:border max-md:bg-card max-md:px-3.5 max-md:py-3',
        )}
      >
        <div className={cn('flex min-w-0 grow basis-56 items-start gap-3 sm:gap-4', titleAside && 'max-md:basis-auto')}>
          {media ? (
            <span aria-hidden="true" className="flex shrink-0" data-testid="page-header-media">
              {media}
            </span>
          ) : Icon ? (
            <span aria-hidden="true" className="cz-icon-tile bg-primary-soft text-primary-text">
              <Icon strokeWidth={1.75} />
            </span>
          ) : null}
          <div className="min-w-0">
            {titleAside ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-md:gap-x-1.5 max-md:gap-y-1">
                {titleInBar
                  ? <p className="text-base font-semibold">{title}</p>
                  : <h1 className="workspace-title max-md:font-sans max-md:text-base max-md:font-semibold max-md:tracking-normal max-md:text-foreground">{title}</h1>}
                {titleAside}
              </div>
            ) : titleInBar ? null : (
              <h1 className="workspace-title">{title}</h1>
            )}
            {status ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5" data-testid="page-header-status">
                {status}
                {description ? <p className="workspace-description mt-0">{description}</p> : null}
              </div>
            ) : description ? (
              <p className={cn('workspace-description', titleAside && 'max-md:text-[0.8125rem]')}>{description}</p>
            ) : null}
          </div>
        </div>
        {hasActions ? (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {action}
            {mobilePrimary === 'plus' ? (
              <>
                {secondary?.length ? <PageHeaderMenu items={secondary} className="max-md:hidden" /> : null}
                {primary ? <div className="max-md:hidden"><PageHeaderPrimary action={primary} mode="none" /></div> : null}
                {primary || secondary?.length ? <PageHeaderMenu items={[...(primary ? [primary] : []), ...(secondary ?? [])]} trigger="plus" className="md:hidden" /> : null}
              </>
            ) : (
              <>
                {secondary?.length && !titleInBar ? <PageHeaderMenu items={secondary} className={titleAside ? HEAD_CARD_MENU : undefined} /> : null}
                {primary ? <PageHeaderPrimary action={primary} mode={mobilePrimary} /> : null}
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
