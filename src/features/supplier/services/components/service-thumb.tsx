import { createElement, useState } from 'react';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { displayableMediaUrls } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import type { SupplierService } from '@/types/supplier-services';

const ICON_CLASS = 'size-1/2';

interface ServiceThumbProps {
  service: Pick<SupplierService, 'photoUrls' | 'category'>;
  className?: string;
}

export function ServiceThumb({ service, className }: ServiceThumbProps) {
  const [failed, setFailed] = useState<string>();
  const cover = displayableMediaUrls(service.photoUrls)[0];
  const shown = cover && cover !== failed ? cover : null;
  return (
    <div
      aria-hidden="true"
      className={cn('size-12 shrink-0 overflow-hidden rounded-md', shown ? 'bg-muted' : 'bg-primary-soft text-primary-text', className)}
      data-service-thumb={shown ? 'photo' : 'category'}
    >
      {shown ? (
        <img src={shown} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(shown)} />
      ) : (
        <div className="grid size-full place-items-center">{createElement(categoryIcon(service.category), { className: ICON_CLASS, strokeWidth: 1.75 })}</div>
      )}
    </div>
  );
}
