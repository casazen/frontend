import { createElement } from 'react';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { cn } from '@/lib/utils';

const ICON_CLASS = 'size-1/2';

export function CategoryMark({ category, className }: { category: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-text', className)}
      data-category-mark={category}
    >
      {createElement(categoryIcon(category), { className: ICON_CLASS, strokeWidth: 1.75 })}
    </span>
  );
}
