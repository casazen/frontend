import { useTranslation } from 'react-i18next';
import { Loader2, Home } from 'lucide-react';
import { VetrinaPropertyRow } from './vetrina-property-row';
import type { OrgBookingSite } from '../domain/use-org-domain';
import type { Property } from '@/types';

interface VetrinaPropertyListProps {
  properties: Property[];
  isLoading: boolean;
  bookingSite: OrgBookingSite;
  canReadProperty: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function VetrinaPropertyList({
  properties,
  isLoading,
  bookingSite,
  canReadProperty,
  selectedId,
  onSelect,
}: VetrinaPropertyListProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <Home className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t('directBooking.noProperties')}</p>
      </div>
    );
  }

  return (
    <div className="divide-y rounded-md border bg-card" data-testid="vetrina-property-list">
      {properties.map((property) => (
        <VetrinaPropertyRow
          key={property.id}
          property={property}
          canReadProperty={canReadProperty}
          bookingSite={bookingSite}
          isSelected={selectedId === property.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
