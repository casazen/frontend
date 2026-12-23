import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ListPaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  /** The foot of a `singleRow` list: the size of the list next to the page and, on a phone, only the arrows. */
  total?: string;
}

export function ListPagination({ page, pageSize, totalCount, onPageChange, total }: ListPaginationProps) {
  const { t } = useTranslation();
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  if (pageCount <= 1) return total ? <span aria-hidden="true" className="ms-auto tabular-nums">{total}</span> : null;
  const word = total ? 'max-md:sr-only' : undefined;

  return (
    <nav aria-label={t('listView.pagination.label')} className={cn('flex flex-wrap items-center gap-2', total && 'w-full justify-end')} data-testid="list-pagination">
      <span className={total ? 'tabular-nums max-md:flex-1' : 'text-sm text-foreground/70'}>
        {t('listView.pagination.page', { page, pageCount })}
        {total ? <span aria-hidden="true"> · {total}</span> : null}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className={word}>{t('listView.pagination.previous')}</span>
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        <span className={word}>{t('listView.pagination.next')}</span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
