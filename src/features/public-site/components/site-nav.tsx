import { Link } from 'react-router-dom';
import type { SiteNavItem } from './use-site-nav-items';

export function SiteNav({ items, label }: { items: readonly SiteNavItem[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label} className="hidden shrink-0 items-center lg:flex xl:gap-1" data-testid="public-site-nav">
      {items.map((item) => (
        <Link
          key={item.id}
          to={item.to}
          className="inline-flex h-11 items-center rounded-[var(--cz-public-radius)] whitespace-nowrap px-2 text-sm font-semibold xl:px-2.5 hover:bg-black/5"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
