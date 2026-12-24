import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { withListReturn } from '@/lib/list-return';
import type { PageCrumb } from '@/lib/page-crumbs';
import { cn } from '@/lib/utils';

interface PageCrumbsProps {
  items: PageCrumb[];
  /** The trail as the boards of «Immobili» draw it: links underlined at rest. */
  underlined?: boolean;
}

export function PageCrumbs({ items, underlined = false }: PageCrumbsProps) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('breadcrumb.ariaLabel')} data-testid="page-crumbs" className="hidden md:block">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${index}-${item.label}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
              {item.to && !isCurrent ? (
                <Link
                  to={withListReturn(item.to)}
                  className={cn('truncate rounded-sm outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring', underlined && 'underline')}
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isCurrent ? 'page' : undefined} className={cn('truncate', isCurrent && 'font-medium text-foreground')}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
