import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Ellipsis, Plus, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useUiStore } from '@/store/ui-store';
import { cn } from '@/lib/utils';

export interface PageHeaderAction {
  label: string;
  icon?: LucideIcon;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  testId?: string;
  variant?: 'default' | 'outline';
}

export interface PageHeaderMenuAction extends PageHeaderAction {
  danger?: boolean;
}

export type PageHeaderMenuItem = PageHeaderMenuAction | { separator: true };

/** `plus`: on a phone the primary and the other actions are all in one «+» menu at the top, as on a home with several ways to start. */
export type MobilePrimaryMode = 'bar' | 'fab' | 'none' | 'plus';

function ActionContent({ action }: { action: PageHeaderAction }) {
  const Icon = action.icon;
  return (
    <>
      {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {action.label}
    </>
  );
}

const BAR_STYLES = {
  wrapper:
    'max-md:pointer-events-none max-md:fixed max-md:inset-x-0 max-md:bottom-(--primary-bottom) max-md:z-40 max-md:bg-linear-to-t max-md:from-background max-md:via-background/90 max-md:to-transparent max-md:px-4 max-md:pb-3 max-md:pt-6',
  button: 'max-md:pointer-events-auto max-md:h-12 max-md:w-full max-md:rounded-xl max-md:text-base max-md:shadow-lg',
};
const FAB_STYLES = {
  wrapper: 'max-md:pointer-events-none max-md:fixed max-md:bottom-(--primary-bottom) max-md:right-4 max-md:z-40 max-md:pb-3',
  button: 'max-md:pointer-events-auto max-md:h-14 max-md:rounded-full max-md:px-6 max-md:text-base max-md:shadow-lg',
};

export function PageHeaderBar({ mode, className, children }: { mode: MobilePrimaryMode; className?: string; children: ReactNode }) {
  const barIsThere = useUiStore((state) => state.bottomBarVisible);
  const setMobilePrimaryVisible = useUiStore((state) => state.setMobilePrimaryVisible);
  const fixed = mode !== 'none';
  const styles = mode === 'fab' ? FAB_STYLES : BAR_STYLES;

  useEffect(() => {
    if (!fixed) return undefined;
    setMobilePrimaryVisible(true);
    return () => setMobilePrimaryVisible(false);
  }, [fixed, setMobilePrimaryVisible]);

  return (
    <div
      data-testid="page-header-primary"
      data-mobile-primary={mode}
      className={cn(fixed && styles.wrapper, className)}
      style={
        fixed
          ? ({
              '--primary-bottom': barIsThere
                ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))'
                : 'env(safe-area-inset-bottom, 0px)',
            } as CSSProperties)
          : undefined
      }
    >
      {children}
    </div>
  );
}

interface PageHeaderPrimaryProps {
  action: PageHeaderAction;
  mode: MobilePrimaryMode;
}

/**
 * The one primary action of a page (UI-05). On a computer it is a button next to the title; on a phone, with `bar` or `fab`,
 * the same button is fixed above the bottom bar so that it is always in reach, and says so (`mobilePrimaryVisible`) to the
 * page and to the toasts. It is one element, moved by CSS: the page has a single copy of it, for keyboards, screen readers
 * and tests.
 */
export function PageHeaderPrimary({ action, mode }: PageHeaderPrimaryProps) {
  const fixed = mode !== 'none';
  const styles = mode === 'fab' ? FAB_STYLES : BAR_STYLES;
  const buttonClass = cn('max-md:min-h-11', fixed && styles.button);

  return (
    <PageHeaderBar mode={mode}>
      {action.to ? (
        <Button asChild variant={action.variant} className={buttonClass}>
          <Link to={action.to} data-testid={action.testId}>
            <ActionContent action={action} />
          </Link>
        </Button>
      ) : (
        <Button type="button" variant={action.variant} className={buttonClass} onClick={action.onClick} disabled={action.disabled} data-testid={action.testId}>
          <ActionContent action={action} />
        </Button>
      )}
    </PageHeaderBar>
  );
}

/** Radix gives the focus back to "⋯" after the menu closes, even when the chosen action has just put it in a panel it opened. */
function keepFocusTheActionMoved(event: Event) {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) event.preventDefault();
}

interface PageHeaderMenuProps {
  items: PageHeaderMenuItem[];
  trigger?: 'more' | 'plus';
  className?: string;
}

export function PageHeaderMenu({ items, trigger = 'more', className }: PageHeaderMenuProps) {
  const { t } = useTranslation();
  const plus = trigger === 'plus';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant={plus ? 'default' : 'outline'}
          data-testid={plus ? 'page-header-plus' : 'page-header-more'}
          aria-label={t(plus ? 'pageHeader.createActions' : 'pageHeader.moreActions')}
          className={cn('max-md:h-11 max-md:w-11', className)}
        >
          {plus ? <Plus className="h-5 w-5" aria-hidden="true" /> : <Ellipsis className="h-5 w-5" aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52" onCloseAutoFocus={keepFocusTheActionMoved}>
        {items.map((item, index) => {
          if ('separator' in item) return <DropdownMenuSeparator key={`separator-${index}`} />;

          const itemClass = cn('min-h-9 gap-2 px-3 max-md:min-h-11', item.danger && 'text-destructive focus:text-destructive');
          return item.to ? (
            <DropdownMenuItem key={`${index}-${item.label}`} asChild className={itemClass}>
              <Link to={item.to} data-testid={item.testId}>
                <ActionContent action={item} />
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              key={`${index}-${item.label}`}
              className={itemClass}
              disabled={item.disabled}
              data-testid={item.testId}
              onSelect={() => item.onClick?.()}
            >
              <ActionContent action={item} />
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
