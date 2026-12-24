import { useSearchParams } from 'react-router-dom';
import { MARKETPLACE_QUERY_PARAM } from './marketplace-paths';

export function useSearchWords() {
  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(MARKETPLACE_QUERY_PARAM) ?? '';
  const setWords = (next: string) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next) params.set(MARKETPLACE_QUERY_PARAM, next);
        else params.delete(MARKETPLACE_QUERY_PARAM);
        return params;
      },
      { replace: true },
    );
  return { words, setWords };
}
