import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { useBooking } from '@/features/public-booking/booking/booking-context';

interface PropertyUtilBarProps {
  basePath: string;
  hasOtherHomes: boolean;
  name: string;
}

export function PropertyUtilBar({ basePath, hasOtherHomes, name }: PropertyUtilBarProps) {
  const { t } = useTranslation();
  const { linkTo } = useBooking();
  const { state } = useLocation();
  const fromSearch = typeof state?.platformQuery === 'string';
  const backTo = fromSearch ? { pathname: '/search', search: state.platformQuery } : hasOtherHomes ? linkTo(basePath) : null;
  if (!backTo) return null;

  return (
    <nav aria-label={t('publicProperty.breadcrumb')} className="pp-crumbs" data-testid="property-util-bar">
      <ol>
        <li>
          <Link to={backTo} data-testid="property-back">
            {t(fromSearch ? 'platformSearch.back' : 'publicProperty.back')}
          </Link>
        </li>
        <li aria-current="page">
          <ChevronRight aria-hidden />
          <span>{name}</span>
        </li>
      </ol>
    </nav>
  );
}
