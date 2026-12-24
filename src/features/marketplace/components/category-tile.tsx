import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { categoryIcon } from '../lib/category-icons';
import { marketplaceCategoryPath } from '../lib/marketplace-paths';

const ICON = { className: 'size-4' };

interface CategoryTileProps {
  category: string;
  count: number;
  current: boolean;
}

export function CategoryTile({ category, count, current }: CategoryTileProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  return (
    <Link
      to={marketplaceCategoryPath(category)}
      aria-current={current ? 'page' : undefined}
      className={cn(
        'flex min-w-0 rounded-lg border bg-card hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isPhone ? 'min-h-13 items-center gap-2.5 px-3 py-2' : 'flex-col gap-2 p-3.5',
        current && 'border-primary bg-primary-soft',
      )}
      data-testid={`marketplace-category-${category}`}
    >
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text">
        {createElement(categoryIcon(category), ICON)}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <b className="text-sm wrap-break-word">{getServiceCategoryLabel(category, t)}</b>
        <span className="text-xs text-muted-foreground">{t(isPhone ? 'marketplace.categories.countShort' : 'marketplace.categories.countNear', { count })}</span>
      </span>
    </Link>
  );
}
