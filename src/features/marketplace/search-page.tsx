import { useTranslation } from 'react-i18next';
import { MarketplaceFrame } from './components/marketplace-frame';
import { SupplierResults } from './components/supplier-results';
import { useSearchWords } from './lib/use-search-words';
import { useSupplierFilters } from './lib/use-supplier-filters';
import { useSupplierList } from './lib/use-supplier-list';

export function MarketplaceSearchPage() {
  const { t } = useTranslation();
  const { words, setWords } = useSearchWords();
  const filters = useSupplierFilters();
  const list = useSupplierList(filters, { q: words.trim() || undefined });

  return (
    <MarketplaceFrame section="discover" title={t('marketplace.title')} description={t('marketplace.search.description')} requests>
      <SupplierResults list={list} filters={filters} words={words.trim()} onSearch={setWords} />
    </MarketplaceFrame>
  );
}
