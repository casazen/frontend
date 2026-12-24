import { Link, useParams } from 'react-router-dom';
import { LayoutGrid } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useServiceCategories } from '@/queries/use-service-categories';
import { MarketplaceFrame } from './components/marketplace-frame';
import { EmptyCard, SupplierResults } from './components/supplier-results';
import { MARKETPLACE_PATH } from './lib/marketplace-paths';
import { useSearchWords } from './lib/use-search-words';
import { useSupplierFilters } from './lib/use-supplier-filters';
import { useSupplierList } from './lib/use-supplier-list';

export function MarketplaceCategoryPage() {
  const { t } = useTranslation();
  const { category = '' } = useParams();
  const catalog = useServiceCategories();
  const known = catalog.data?.includes(category) ?? true;
  const { words, setWords } = useSearchWords();
  const filters = useSupplierFilters();
  const list = useSupplierList(filters, { category, q: words.trim() || undefined, enabled: known });

  return (
    <MarketplaceFrame section="discover" title={t('marketplace.title')} description={t('marketplace.search.description')} requests>
      {known ? (
        <SupplierResults list={list} filters={filters} category={category} words={words.trim()} onSearch={setWords} />
      ) : (
        <EmptyCard
          testId="marketplace-category-unknown"
          icon={LayoutGrid}
          title={t('marketplace.category.notFound')}
          text={t('marketplace.category.notFoundHint')}
          action={
            <Button asChild variant="outline" size="sm" className="max-md:min-h-11">
              <Link to={MARKETPLACE_PATH}>{t('marketplace.category.seeAll')}</Link>
            </Button>
          }
        />
      )}
    </MarketplaceFrame>
  );
}
