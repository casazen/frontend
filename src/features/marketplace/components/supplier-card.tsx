import { Check, ImageIcon, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DeskPill } from '@/components/shared/desk/desk';
import { Face } from '@/components/shared/face';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { displayableMediaUrls } from '@/lib/media-url';
import type { SupplierPicker } from '@/types/service-request';
import { ratingLabel, responseLabel, supplierPriceLabel, supplierReach } from '../lib/supplier-labels';
import { RecommendedBadge } from './recommended-badge';
import { VerifiedBadge } from './verified-badge';

interface SupplierCardProps {
  supplier: SupplierPicker;
  onOpen: (supplier: SupplierPicker, opener: HTMLElement) => void;
  onRequestQuote?: (supplier: SupplierPicker) => void;
}

/** The first photo of the supplier's showcase, or its initials when it has none: a face in a grid of names. */
export function SupplierFace({ supplier, className }: { supplier: Pick<SupplierPicker, 'legalName' | 'photoUrls'>; className?: string }) {
  return <Face name={supplier.legalName} photoUrls={supplier.photoUrls} className={className} testId="supplier-photo" />;
}

function CoverPhoto({ supplier, className }: { supplier: SupplierPicker; className: string }) {
  const url = displayableMediaUrls(supplier.photoUrls)[0];
  return (
    <div className={`grid shrink-0 place-items-center overflow-hidden bg-muted text-muted-foreground ${className}`} data-testid="supplier-photo">
      {url ? <img src={url} alt="" loading="lazy" className="size-full object-cover" /> : <ImageIcon aria-hidden="true" className="size-6" />}
    </div>
  );
}

function SupplierRating({ rating, name }: { rating: string; name: string | null }) {
  return (
    <span data-testid="marketplace-supplier-rating">
      <span aria-hidden="true">{rating}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

export function SupplierCard({ supplier, onOpen, onRequestQuote }: SupplierCardProps) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const price = supplierPriceLabel(supplier, t, i18n.language);
  const response = responseLabel(supplier, t);
  const jobs = supplier.completedJobs ? t('marketplace.supplierCard.jobs', { count: supplier.completedJobs }) : null;
  const rating = ratingLabel(supplier, i18n.language);
  const ratingName = rating ? t('marketplace.supplierCard.rating', { rating, count: supplier.ratingCount ?? 0 }) : null;
  const reach = supplierReach(supplier, t, i18n.language);
  const trusted = supplier.hostOrigin ? (
    <DeskPill tone="success" className="shrink-0 gap-1" data-testid="supplier-trusted-badge">
      <Check aria-hidden="true" className="size-3" />
      {t('marketplace.trusted')}
    </DeskPill>
  ) : null;
  const badges = (
    <>
      {supplier.verified ? <VerifiedBadge /> : null}
      {supplier.recommended ? <RecommendedBadge tone="neutral" /> : null}
    </>
  );
  const name = <b data-testid="supplier-name" className="min-w-0 wrap-break-word">{supplier.legalName}</b>;
  const sheet = (
    <Button type="button" variant="outline" size="sm" className="h-9 px-3 text-[13px] max-md:h-11" onClick={(event) => onOpen(supplier, event.currentTarget)} data-testid="marketplace-view-sheet">
      {t('marketplace.card.viewSheet')}
    </Button>
  );
  const quote = onRequestQuote ? (
    <Button type="button" variant="ink" size="sm" className="h-9 px-3 text-[13px] max-md:h-11" onClick={() => onRequestQuote(supplier)} data-testid="marketplace-request-quote">
      {t('marketplace.card.requestQuote')}
    </Button>
  ) : null;

  if (isPhone) {
    return (
      <article className="min-w-0 space-y-2.5 rounded-lg border bg-card p-3" data-testid={`marketplace-supplier-${supplier.orgId}`}>
        <div className="flex gap-2.5">
          <CoverPhoto supplier={supplier} className="size-16 rounded-md" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1 text-[13px]">
              {name}
              {trusted}
              {badges}
            </div>
            <p className="text-xs text-muted-foreground wrap-break-word" data-testid="marketplace-supplier-categories">{reach}</p>
            {rating || jobs || price ? (
              <p className="text-xs" data-testid="marketplace-supplier-facts">
                {rating || jobs ? (
                  <span className="font-semibold">
                    {rating ? <SupplierRating rating={rating} name={ratingName} /> : null}
                    {rating && jobs ? ' · ' : null}
                    {jobs}
                  </span>
                ) : null}
                {(rating || jobs) && price ? ' · ' : null}
                {price}
              </p>
            ) : null}
            {response ? <p className="text-xs">{response}</p> : null}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2" data-testid="marketplace-supplier-actions">
          {supplier.showcaseSlug ? (
            <Button asChild variant="outline" size="sm" className="h-11 px-3 text-[13px]">
              <Link to={`/fornitori/${encodeURIComponent(supplier.showcaseSlug)}`}>{t('marketplace.drawer.showcase')}</Link>
            </Button>
          ) : null}
          {sheet}
          {quote}
        </div>
      </article>
    );
  }

  return (
    <article className="row-span-4 grid min-w-0 grid-rows-subgrid gap-y-0 overflow-hidden rounded-lg border bg-card" data-testid={`marketplace-supplier-${supplier.orgId}`}>
      <CoverPhoto supplier={supplier} className="h-30" />
      <div className="space-y-1.5 px-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          {name}
          {trusted}
        </div>
        {supplier.verified || supplier.recommended ? <div className="flex flex-wrap gap-2">{badges}</div> : null}
      </div>
      <div className="space-y-1.5 px-4 pb-3.5 pt-1.5">
        <p className="text-[13px] text-muted-foreground wrap-break-word" data-testid="marketplace-supplier-categories">{reach}</p>
        {rating || jobs ? (
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-testid="marketplace-supplier-jobs">
            {rating ? (
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-foreground">
                <Star aria-hidden="true" className="size-3.5" />
                <SupplierRating rating={rating} name={ratingName} />
              </span>
            ) : null}
            {jobs ? <span>{rating ? '· ' : ''}{jobs}</span> : null}
          </p>
        ) : null}
        {response ? <p className="text-xs">{response}</p> : null}
        {price ? <p className="text-[13px] font-semibold" data-testid="marketplace-supplier-facts">{price}</p> : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-muted px-4 py-3" data-testid="marketplace-supplier-actions">
        {sheet}
        {quote}
      </div>
    </article>
  );
}
