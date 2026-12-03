import { useLocation } from 'react-router-dom';
import { propertyConnectionJourneyPath } from '@/features/properties/properties-paths';
import { withReturnTo } from './return-to';

export function usePropertyConnectionJourney() {
  const { pathname, search, hash } = useLocation();
  return (propertyId?: string | null) => {
    const previous = new URLSearchParams(search);
    const selected = propertyId ?? previous.get('propertyId');
    if (selected) previous.set('propertyId', selected);
    const query = previous.toString();
    return withReturnTo(propertyConnectionJourneyPath(selected), pathname + (query ? `?${query}` : '') + hash);
  };
}
