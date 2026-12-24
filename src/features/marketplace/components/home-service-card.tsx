import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { marketplaceCategoryPath } from '../lib/marketplace-paths';
import { EntryTile } from './entry-tile';
import { CARD_BUTTON, CARD_NOTE, CARD_TEXT, MarketplaceCard } from './marketplace-card';
import { MarketplaceRow } from './marketplace-list';

interface HomeServiceCardProps {
  category: string;
  count: number;
  /** The town of the properties, when they are all in the same one. */
  place: string | null;
}

export function HomeServiceCard({ category, count, place }: HomeServiceCardProps) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const name = getServiceCategoryLabel(category, t);
  const to = marketplaceCategoryPath(category);
  const testId = `marketplace-category-${category}`;
  const textKey = `marketplace.categories.text.${category}`;
  const suppliers =
    count === 0 ? t('marketplace.categories.none') : place ? t('marketplace.categories.countIn', { count, place }) : t('marketplace.categories.countNear', { count });

  if (isPhone) return <MarketplaceRow name={name} detail={suppliers} to={to} openTestId={testId} />;

  return (
    <MarketplaceCard
      tile={<EntryTile name={name} brand={false} />}
      name={name}
      actions={
        <Button asChild variant="outline" size="sm" className={CARD_BUTTON}>
          <Link to={to} aria-label={t('marketplace.categories.seeAria', { name })} data-testid={testId}>
            {t('marketplace.categories.see')}
          </Link>
        </Button>
      }
    >
      {i18n.exists(textKey) ? <p className={CARD_TEXT}>{t(textKey)}</p> : null}
      <p className={CARD_NOTE}>{suppliers}</p>
    </MarketplaceCard>
  );
}
