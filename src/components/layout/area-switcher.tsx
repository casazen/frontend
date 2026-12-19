import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronsUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { accountRoleLabel } from '@/features/account/account-roles';
import { areaDescriptionKey, getAccessibleAreas, getArea } from '@/config/areas';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { AppContextKey } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { NavIcon } from './nav-icon';
import { useRailTooltip } from './rail-tooltip';

interface AreaSwitcherProps {
  contextKey: AppContextKey;
  organizationName?: string | null;
  collapsed?: boolean;
  className?: string;
}

/**
 * Where the user is and where else it can go (UI-04a): the icon in the accent of the area, its name and the
 * organization, and a menu with the areas the user can open (name, what each is for, the current one ticked).
 * It replaces the icon tabs of the sidebar. With a single area there is nothing to choose: the switcher is only the
 * heading of the sidebar.
 *
 * The menu is a Radix menu: `aria-haspopup`/`aria-expanded` on the button, focus on the current area when it opens,
 * arrows to move, Esc to close and focus back on the button. Choosing an area opens its home; the area is remembered
 * between visits by the workspace (`casazen:active-context`, the server side is UI-13).
 */
export function AreaSwitcher({ contextKey, organizationName = null, collapsed = false, className }: AreaSwitcherProps) {
  const { t } = useTranslation();
  const unifiedNavigation = useFeatureFlags().flags.unifiedNavigation;
  const { contexts, setActiveContext } = useWorkspace();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Radix puts the focus on the menu when it opens; here it goes on the current area, so that the arrows start from it.
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const roleFor = (key: AppContextKey) => {
    const role = contexts.find(context => context.contextKey === key)?.roleKey;
    if (role === 'property_owner') return t('roles.PropertyOwner');
    if (role === 'long_term_landlord') return t('roles.LongTermLandlord');
    if (role === 'property_manager') return t('roles.PropertyManager');
    if (role === 'platform_admin') return t('roles.Admin');
    if (role === 'supplier') return t('roles.Supplier');
    return accountRoleLabel(role, t);
  };
  const areas = getAccessibleAreas(contexts);
  const current = getArea(contextKey);
  const currentName = t(current.nameKey);
  const role = roleFor(contextKey);
  const hasChoice = areas.length > 1;
  const { triggerProps, tooltip } = useRailTooltip(currentName, collapsed);

  const face = (
    <>
      <span
        data-area={current.accent}
        className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
      >
        <NavIcon name={current.icon} className="h-5 w-5" />
      </span>
      {collapsed ? null : (
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[.9375rem] font-semibold leading-tight">{currentName}</span>
          {organizationName ? (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{organizationName}{role && role !== currentName && <span> · {role}</span>}</span>
          ) : contextKey === 'admin' ? (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{t('areas.admin.owner')}</span>
          ) : null}
          {contextKey === 'long-rent' ? (
            <Badge variant="outline" data-testid="area-internal-use" className="mt-1 font-normal">{t('areas.longRent.internal')}</Badge>
          ) : null}
        </span>
      )}
      {hasChoice && !collapsed ? (
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ) : null}
    </>
  );

  const faceClass = cn('flex w-full min-w-0 items-center gap-3 rounded-lg p-2', collapsed && 'justify-center px-0');

  if (!hasChoice) {
    return (
      <>
        <div
          data-testid="area-header"
          className={cn(faceClass, className)}
          onPointerEnter={triggerProps.onPointerEnter}
          onPointerLeave={triggerProps.onPointerLeave}
        >
          {face}
          {collapsed ? (
            <span className="sr-only">{organizationName ? `${currentName}, ${organizationName}` : currentName}</span>
          ) : null}
        </div>
        {tooltip}
      </>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-testid="area-switcher"
          aria-label={t('areas.switcher.current', { name: currentName })}
          className={cn(
            faceClass,
            'min-h-14 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent',
            className,
          )}
          {...triggerProps}
        >
          {face}
        </button>
      </DropdownMenuTrigger>
      {tooltip}
      <DropdownMenuContent
        ref={menuRef}
        align="start"
        data-testid="area-switcher-menu"
        className="w-[min(22rem,calc(100vw-1.5rem))] p-2"
      >
        <DropdownMenuLabel className="truncate px-3 pb-1 pt-2">
          {organizationName ? t('areas.switcher.heading', { organization: organizationName }) : t('areas.switcher.headingAlone')}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={contextKey}
          onValueChange={(value) => {
            if (value !== contextKey) setActiveContext(value as AppContextKey);
          }}
        >
          {areas.map((area) => {
            const selected = area.key === contextKey;
            const areaRole = roleFor(area.key);
            return (
              <DropdownMenuRadioItem
                key={area.key}
                value={area.key}
                data-testid={`area-option-${area.key}`}
                data-area={area.accent}
                className="min-h-16 gap-3 rounded-lg px-3 py-3 data-[state=checked]:bg-primary/10"
              >
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                    selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  <NavIcon name={area.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t(area.nameKey)}{areaRole && areaRole !== t(area.nameKey) && <span className="font-normal text-muted-foreground"> · {areaRole}</span>}</span>
                  {contextKey !== 'admin' && (
                    <span className="block text-sm leading-snug text-muted-foreground">{t(areaDescriptionKey(area, unifiedNavigation))}</span>
                  )}
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
        {role ? (
          <p data-testid="area-switcher-role" className="px-3 pb-1 pt-2 text-xs text-muted-foreground">
            {t('areas.switcher.roleNote', { role })}
          </p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
