import { Mail, Search, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useServiceCategories } from '@/queries/use-service-categories';
import { countByCategory } from '../lib/category-groups';
import type { SupplierFilters } from '../lib/use-supplier-filters';
import type { useSupplierList } from '../lib/use-supplier-list';
import { useSuppliersSettingsPath } from '../lib/use-suppliers-settings-path';
import { CategoryTile } from './category-tile';
import { SupplierFiltersBar } from './supplier-filters';
import { SupplierGrid } from './supplier-grid';
import { SuppliersError, SuppliersLoading } from './suppliers-state';

interface SupplierResultsProps {
  list: ReturnType<typeof useSupplierList>;
  filters: SupplierFilters;
  category?: string;
  words: string;
  onSearch: (words: string) => void;
}

export function EmptyCard({ icon: Icon, title, text, action, testId }: { icon: LucideIcon; title?: string; text?: string; action?: ReactNode; testId?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-4 py-6 text-center" role="status" data-testid={testId}>
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary-soft text-primary-text">
        <Icon className="size-4" />
      </span>
      {title ? <p className="font-semibold">{title}</p> : null}
      {text ? <p className="max-w-md text-[13px] wrap-break-word">{text}</p> : null}
      {action}
    </div>
  );
}

/** Board 31b: the kinds of work, one row of filters, the suppliers. */
export function SupplierResults({ list, filters, category, words, onSearch }: SupplierResultsProps) {
  const { t } = useTranslation();
  const categories = useServiceCategories();
  const settingsPath = useSuppliersSettingsPath();
  const { query, everywhere, all, items, counts } = list;
  const byCategory = countByCategory(everywhere.data?.items ?? []);

  const invite = settingsPath ? (
    <Button asChild variant="outline" size="sm" className="max-md:min-h-11">
      <Link to={settingsPath} data-testid="marketplace-invite-supplier">
        <Mail aria-hidden="true" className="size-4" />
        {t('marketplace.inviteSupplier')}
      </Link>
    </Button>
  ) : null;
  const clear = (
    <Button type="button" size="sm" variant="outline" className="max-md:min-h-11" onClick={filters.clear}>
      {t('marketplace.clearFilters')}
    </Button>
  );

  let results;
  if (query.isLoading) results = <SuppliersLoading />;
  else if (query.isError && !query.data) results = <SuppliersError error={query.error} onRetry={() => void query.refetch()} />;
  else if (items.length > 0) {
    results = (
      <>
        <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground" role="status" data-testid="marketplace-result-count">
          {t('marketplace.results.of', { name: category ? getServiceCategoryLabel(category, t) : t('marketplace.results.suppliers'), shown: items.length, total: all.length })}
        </p>
        <SupplierGrid suppliers={items} />
      </>
    );
  } else if (all.length > 0) {
    results = <EmptyCard testId="marketplace-no-match" icon={Search} title={t(filters.verifiedOnly ? 'marketplace.noVerified' : 'marketplace.noneOfThese')} action={clear} />;
  } else if (words) {
    results = <EmptyCard testId="marketplace-no-match" icon={Search} text={t('marketplace.noMatch', { words })} action={invite ?? clear} />;
  } else {
    results = <EmptyCard testId="marketplace-no-network" icon={Search} text={t('marketplace.categories.none')} action={filters.count > 0 ? clear : invite} />;
  }

  return (
    <>
      {categories.data?.length ? (
        <nav aria-label={t('marketplace.categories.title')} className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 xl:grid-cols-6" data-testid="marketplace-categories">
          {categories.data.map((item) => (
            <CategoryTile key={item} category={item} count={byCategory.get(item) ?? 0} current={item === category} />
          ))}
        </nav>
      ) : null}
      <SupplierFiltersBar filters={filters} counts={counts} words={words} onSearch={onSearch} />
      <div className="space-y-2.5 md:space-y-4" aria-busy={query.isFetching}>{results}</div>
    </>
  );
}
