import { useTranslation } from 'react-i18next';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { Property } from '@/types';
import type { OrgBookingSite } from '../domain/use-org-domain';
import { VetrinaPropertyRow } from './vetrina-property-row';

const SKELETON_WIDTHS = ['w-3/5', 'w-1/2', 'w-2/5'];

interface VetrinaPropertyListProps {
  properties: Property[];
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  bookingSite: OrgBookingSite;
  canReadProperty: boolean;
  canPublish: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onLink: (property: Property) => void;
}

export function VetrinaPropertyList({
  properties,
  isLoading,
  isError = false,
  onRetry,
  bookingSite,
  canReadProperty,
  canPublish,
  selectedId,
  onSelect,
  onLink,
}: VetrinaPropertyListProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-4 py-2">
        <span className="sr-only">{t('shared.loading.srOnly')}</span>
        {SKELETON_WIDTHS.map((width) => (
          <div key={width} className="flex items-center justify-between gap-4" aria-hidden="true">
            <Skeleton className={`h-4 ${width}`} />
            <Skeleton className="h-6 w-11 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-2 px-5 py-7 text-center">
        <span className="grid size-10 place-items-center rounded-md bg-danger-soft text-danger-foreground">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <p className="font-semibold">{t('directBooking.loadFailed')}</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden />
          {t('shared.errorFallback.tryAgain')}
        </Button>
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-5 py-7 text-center">
        <span className="grid size-10 place-items-center rounded-md bg-muted text-muted-foreground">
          <Home className="size-5" aria-hidden />
        </span>
        <p className="text-sm text-muted-foreground">{t('directBooking.noProperties')}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card" data-testid="vetrina-property-list">
      {properties.map((property) => (
        <VetrinaPropertyRow
          key={property.id}
          property={property}
          canReadProperty={canReadProperty}
          canPublish={canPublish}
          bookingSite={bookingSite}
          isSelected={selectedId === property.id}
          onSelect={onSelect}
          onLink={onLink}
        />
      ))}
    </ul>
  );
}
