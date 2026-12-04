import { createElement, useState } from 'react';
import { Clock3, Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Monogram } from '@/components/shared/monogram';
import { AlignedCard } from '@/components/ui/card';
import { displayableMediaUrls } from '@/lib/media-url';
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
}

const CHIP_ICON = 'size-3.5 shrink-0';

/** The first photo of the supplier's showcase, or its initials when it has none: a face in a grid of names. */
function SupplierFace({ supplier }: { supplier: Pick<SupplierPicker, 'legalName' | 'photoUrls'> }) {
  const [failed, setFailed] = useState<string>();
  const photo = displayableMediaUrls(supplier.photoUrls)[0];
  if (!photo || photo === failed) return <Monogram name={supplier.legalName} />;
  return <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setFailed(photo)} className="size-12 shrink-0 rounded-2xl object-cover" data-testid="supplier-photo" />;
}

export function SupplierCard({ supplier, rows, onOpen }: SupplierCardProps) {
  const { t, i18n } = useTranslation();
  const price = supplierPriceLabel(supplier, t, i18n.language);
  const response = responseShortLabel(supplier, t);

  return (
    <AlignedCard
      rows={supplierCardRowCount(rows)}
      from="md"
      role="button"
      tabIndex={0}
      onClick={(event) => onOpen(supplier, event.currentTarget)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        onOpen(supplier, event.currentTarget);
      }}
      data-testid={`marketplace-supplier-${supplier.orgId}`}
      className={cn('min-w-0 cursor-pointer py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring', CARD_LIFT)}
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
    </AlignedCard>
  );
}
