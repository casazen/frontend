import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TabCount } from '@/components/ui/tab-count';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { MARKETPLACE_MINE_PATH, MARKETPLACE_PATH } from '../lib/marketplace-paths';
import { useActiveCount } from '../lib/use-active-count';

export type MarketplaceSection = 'discover' | 'mine';

export function MarketplaceTabs({ section }: { section: MarketplaceSection }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const active = useActiveCount();
  const items = [
    { id: 'discover', href: MARKETPLACE_PATH, count: 0 },
    { id: 'mine', href: MARKETPLACE_MINE_PATH, count: active },
  ] as const;

  return (
    <nav aria-label={t('marketplace.sections.label')} className={cn('min-w-0', !isPhone && 'border-b')}>
      <ul role="list" className={cn('flex list-none', isPhone ? 'gap-2' : '-mb-px gap-0.5')}>
        {items.map(({ id, href, count }) => {
          const current = section === id;
          return (
            <li key={id} className="shrink-0">
              <Link
                to={href}
                aria-current={current ? 'page' : undefined}
                data-testid={`marketplace-section-${id}`}
                className={cn(
                  'inline-flex min-h-11 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isPhone
                    ? cn('gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold', current ? 'border-(--ink-700) bg-(--ink-700) text-white' : 'border-(--stone-400) bg-card')
                    : cn('gap-2 border-b-2 px-3 text-sm', current ? 'border-primary font-semibold text-primary-text' : 'border-transparent font-medium text-muted-foreground hover:text-foreground'),
                )}
              >
                {t(`marketplace.sections.${id}`)}
                {count > 0 ? isPhone ? <b className="tabular-nums">{count}</b> : <TabCount solid="staff" count={count} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
