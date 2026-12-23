import { useContext, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search, X } from 'lucide-react';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { CommandPaletteContext } from '@/components/shared/command-palette/command-palette-context';
import { Input } from '@/components/ui/input';
import type { RouteManifestEntry } from '@/config/route-manifest';
import type { NavCounts } from '@/hooks/use-nav-counts';
import { getNavLabel, getNavTabLabel } from '@/lib/nav-labels';
import { NavIcon } from './nav-icon';
import { NavCountPill } from './nav-count-pill';

interface MenuSearchProps {
  entries: RouteManifestEntry[];
  counts: NavCounts;
  onNavigate?: () => void;
  label?: string;
  children: ReactNode;
}

export function MenuSearch({ entries, counts, children, onNavigate, label: searchLabel }: MenuSearchProps) {
  const { t } = useTranslation();
  const placeholder = searchLabel ?? t('nav.searchMenu');
  const palette = useContext(CommandPaletteContext);
  const { pathname } = useLocation();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const settingsEntry = searching && entries.find(entry => entry.path === '/app/account/settings');
  const clear = () => {
    setQuery('');
    input.current?.focus();
  };
  const results = searching ? entries.flatMap(entry => {
    const parent = entries.find(item => item.path === entry.navParent);
    const label = getNavLabel(entry, t);
    const tab = getNavTabLabel(entry, t);
    const section = parent ? getNavLabel(parent, t) : tab !== label ? tab : '';
    return matchesSearch([label, section].join(' '), query) ? [{ entry, label, section }] : [];
  }) : [];

  return (
    <>
      <div className="relative mb-3">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input ref={input} type="search" value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              event.stopPropagation();
              clear();
            }
          }}
          aria-label={placeholder} placeholder={placeholder}
          className="h-11 pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden" />
        {query && (
          <button type="button" onClick={clear} aria-label={t('nav.clearMenuSearch')}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
      {searching ? (
        <>
          {palette && <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 border-b px-2 text-left text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            onClick={event => palette.open(event.currentTarget, query.trim())}>
            {t('startFlow.broaden')}<ChevronRight aria-hidden="true" className="size-4 shrink-0" />
          </button>}
          <p role="status" className={results.length ? 'sr-only' : 'px-2 py-3 text-sm text-muted-foreground'}>
            {results.length ? t('nav.menuResults', { count: results.length }) : t('nav.noMenuResults')}
          </p>
          <ul className="divide-y divide-border">
            {results.map(({ entry, label, section }) => (
              <li key={entry.path}>
                <Link to={entry.path} aria-current={entry.path === pathname ? 'page' : undefined}
                  onClick={() => { setQuery(''); onNavigate?.(); }}
                  className="flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <NavIcon name={entry.icon} className="size-5 shrink-0 text-primary-text" />
                  <span className="min-w-0 flex-1 break-words">
                    <span className="block font-medium">{label}</span>
                    {section && <span className="block text-xs text-muted-foreground">{section}</span>}
                  </span>
                  {entry.navCount && <NavCountPill entry={entry} count={counts[entry.navCount] ?? 0} />}
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
          {settingsEntry && <Link to={{ pathname: settingsEntry.path, search: new URLSearchParams({ q: query.trim() }).toString() }}
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-muted"
            onClick={() => { setQuery(''); onNavigate?.(); }}>
            <Search aria-hidden="true" className="size-4 shrink-0" />
            {t('accountSettings.searchFromMenu', { query: query.trim() })}
          </Link>}
        </>
      ) : children}
    </>
  );
}
