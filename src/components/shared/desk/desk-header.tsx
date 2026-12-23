import { useEffect, useId, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TabCount } from '@/components/ui/tab-count';
import { PageHeaderPrimary, type PageHeaderAction } from '@/components/layout/page-header-actions';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { usePageTitle } from '@/hooks/use-page-title';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui-store';

interface DeskHeaderProps {
  title: string;
  description?: string;
  pill?: ReactNode;
  action?: ReactNode;
  primary?: PageHeaderAction;
}

/** The head of a page of requests: the title, one line under it, and the actions on its last line. The phone has the title in the bar above, and the action fixed at the bottom. */
export function DeskHeader({ title, description, pill, action, primary }: DeskHeaderProps) {
  usePageTitle(title);
  const hasPill = Boolean(pill);
  const setPhoneTitle = useUiStore((state) => state.setPhoneTitle);
  useEffect(() => {
    if (hasPill) return undefined;
    setPhoneTitle(title);
    return () => setPhoneTitle(null);
  }, [title, hasPill, setPhoneTitle]);
  return (
    <div className="flex flex-wrap items-end gap-3" data-testid="page-header">
      <div className={cn('min-w-0 flex-1', !pill && 'max-md:sr-only')}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="workspace-title">{title}</h1>
          {pill}
        </div>
        {description ? <p className="mt-1.5 max-w-[90ch] text-[15px] text-muted-foreground">{description}</p> : null}
      </div>
      {action || primary ? (
        <div className="flex flex-wrap items-center gap-2 md:[&_a]:h-9! md:[&_a]:px-3 md:[&_a]:text-[13px] md:[&_button]:h-9! md:[&_button]:text-[13px]">
          {action}
          {primary ? <PageHeaderPrimary action={primary} mode="bar" /> : null}
        </div>
      ) : null}
    </div>
  );
}

export interface DeskTab {
  label: string;
  href: string;
  current: boolean;
  count?: number;
  countLabel?: string;
}

/** Tabs that are pages: a row of links with room for one thing on the right, and a named select on a phone. */
export function DeskTabs({ label, selectLabel, items, aside, selectTestId }: { label: string; selectLabel: string; items: readonly DeskTab[]; aside?: ReactNode; selectTestId?: string }) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const navigate = useNavigate();
  const id = useId();
  if (isPhone) {
    return (
      <>
        {items.length > 1 ? (
          <nav aria-label={label} className="flex items-center gap-3">
            <label htmlFor={id} className="text-[13px] font-semibold">
              {selectLabel}
            </label>
            <select
              id={id}
              className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-[15px]"
              value={items.find((item) => item.current)?.href}
              data-testid={selectTestId}
              onChange={(event) => void navigate(event.target.value)}
            >
              {items.map((item) => (
                <option key={item.href} value={item.href}>
                  {item.count ? `${item.label} (${item.count})` : item.label}
                </option>
              ))}
            </select>
          </nav>
        ) : null}
        {aside}
      </>
    );
  }
  return (
    <div className="flex items-center gap-4 border-b">
      <nav aria-label={label} className="-mb-px min-w-0 flex-1">
        <ul className="flex gap-0.5 overflow-x-auto">
          {items.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                to={item.href}
                aria-current={item.current ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm',
                  item.current ? 'border-primary font-semibold text-primary-text' : 'border-transparent font-medium text-muted-foreground hover:text-foreground',
                )}
              >
                {item.label}
                {item.count ? <TabCount solid count={item.count} label={item.countLabel} /> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {aside}
    </div>
  );
}
