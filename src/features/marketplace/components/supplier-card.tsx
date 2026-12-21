import { createElement, type KeyboardEvent, type MouseEvent } from 'react';
import { Clock3, Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Face } from '@/components/shared/face';
import { Button } from '@/components/ui/button';
import { AlignedCard } from '@/components/ui/card';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { CARD_LIFT } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { SupplierPicker } from '@/types/service-request';
import { categoryIcon } from '../lib/category-icons';
import { responseShortLabel, supplierCardRowCount, supplierPriceLabel, type SupplierCardRows } from '../lib/supplier-labels';
import { RecommendedBadge } from './recommended-badge';
import { VerifiedBadge } from './verified-badge';

interface SupplierCardProps {
  supplier: SupplierPicker;
  rows: SupplierCardRows;
  onOpen: (supplier: SupplierPicker, opener: HTMLElement) => void;
  /** With it the card has its own buttons, «Vedi la scheda» and «Richiedi un preventivo», instead of being one big button. */
  onRequestQuote?: (supplier: SupplierPicker) => void;
}

const CHIP_ICON = 'size-3.5 shrink-0';

/** The first photo of the supplier's showcase, or its initials when it has none: a face in a grid of names. */
export function SupplierFace({ supplier, className }: { supplier: Pick<SupplierPicker, 'legalName' | 'photoUrls'>; className?: string }) {
  return <Face name={supplier.legalName} photoUrls={supplier.photoUrls} className={className} testId="supplier-photo" />;
}

export function SupplierCard({ supplier, rows, onOpen, onRequestQuote }: SupplierCardProps) {
  const { t, i18n } = useTranslation();
  const price = supplierPriceLabel(supplier, t, i18n.language);
  const response = responseShortLabel(supplier, t);

  const withActions = onRequestQuote !== undefined;
  const asButton = withActions ? {} : {
    role: 'button',
    tabIndex: 0,
    onClick: (event: MouseEvent<HTMLDivElement>) => onOpen(supplier, event.currentTarget),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      onOpen(supplier, event.currentTarget);
    },
  };

  return (
    <AlignedCard
      rows={(supplierCardRowCount(rows) + (withActions ? 1 : 0)) as 2 | 3 | 4 | 5}
      from="md"
      {...asButton}
      data-testid={`marketplace-supplier-${supplier.orgId}`}
      className={cn('min-w-0 py-4', !withActions && 'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring', CARD_LIFT)}
    >
      <div className="flex items-start gap-3">
        <SupplierFace supplier={supplier} />
        <div className="min-w-0 flex-1">
          <span data-testid="supplier-name" className="block min-w-0 break-words text-lg font-semibold leading-snug">{supplier.legalName}</span>
          {supplier.recommended || supplier.verified ? (
            <span className="mt-1 flex min-w-0 flex-wrap gap-1">
              {supplier.recommended ? <RecommendedBadge /> : null}
              {supplier.verified ? <VerifiedBadge /> : null}
            </span>
          ) : null}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5" data-testid="marketplace-supplier-categories">
        {supplier.categories.map((category) => (
          <li key={category} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
            {createElement(categoryIcon(category), { className: CHIP_ICON, 'aria-hidden': true })}
            {getServiceCategoryLabel(category, t)}
          </li>
        ))}
      </ul>
      {rows.facts ? (
        price || response ? (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80" data-testid="marketplace-supplier-facts">
            {price ? (
              <li className="inline-flex items-center gap-1.5">
                <Tag aria-hidden="true" className="size-4 shrink-0 text-foreground/60" />
                {price}
              </li>
            ) : null}
            {response ? (
              <li className="inline-flex items-center gap-1.5">
                <Clock3 aria-hidden="true" className="size-4 shrink-0 text-foreground/60" />
                {response}
              </li>
            ) : null}
          </ul>
        ) : (
          <div />
        )
      ) : null}
      {rows.bio ? (
        supplier.bio ? (
          <p className="mt-1 line-clamp-2 break-words text-xs text-foreground/70">{supplier.bio}</p>
        ) : (
          <div />
        )
      ) : null}
      {withActions ? (
        <div className="mt-3 flex flex-wrap items-end gap-2" data-testid="marketplace-supplier-actions">
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={(event) => onOpen(supplier, event.currentTarget)}>
            {t('marketplace.card.viewSheet')}
          </Button>
          <Button type="button" size="sm" className="min-h-11" onClick={() => onRequestQuote(supplier)} data-testid="marketplace-request-quote">
            {t('marketplace.card.requestQuote')}
          </Button>
        </div>
      ) : null}
    </AlignedCard>
  );
}
