import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterSearchInput } from '@/components/shared/filter-row';

const SEARCH_DELAY_MS = 300;

export function SupplierSearchBox({ value, onSearch }: { value: string; onSearch: (words: string) => void }) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const hand = (words: string) => {
    clearTimeout(timer.current);
    onSearch(words);
    setTyped(null);
  };

  return (
    <form
      role="search"
      className="min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        hand(typed ?? value);
      }}
    >
      <FilterSearchInput
        label={t('marketplace.search.label')}
        value={typed ?? value}
        placeholder={t('marketplace.search.placeholder')}
        data-testid="marketplace-search"
        onChange={(event) => {
          const words = event.target.value;
          setTyped(words);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => hand(words), SEARCH_DELAY_MS);
        }}
      />
    </form>
  );
}
