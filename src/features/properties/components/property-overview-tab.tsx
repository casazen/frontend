import { requiresItalianCin } from '@/lib/cin-format';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { ReactNode } from 'react';
import type { PropertyDetailDto } from '@/types';
import { PRICING_SECTION_ID } from '../lib/property-sheet';
import { PropertyApeCard } from './property-ape-card';
import { PropertyBookingsCard } from './property-bookings-card';
import { PropertyMoreDetails } from './property-more-details';
import { PropertyPoliceCard } from './property-police-card';
import { PropertyServicesCard } from './property-services-card';
import { PropertySheetStatusCard } from './property-sheet-status-card';
import { PropertySuggestionsCard } from './property-suggestions-card';
import { PropertyTicinoCard } from './property-ticino-card';
import { WelcomeQrCard } from './welcome-qr-card';

interface PropertyOverviewTabProps {
  property: PropertyDetailDto;
  nextStep: ReactNode;
  canWrite: boolean;
  canReadBookings: boolean;
  canCreateBooking: boolean;
  canConfigure: boolean;
  welcomeQr: boolean;
  openPricing: boolean;
}

export function PropertyOverviewTab({ property, nextStep, canWrite, canReadBookings, canCreateBooking, canConfigure, welcomeQr, openPricing }: PropertyOverviewTabProps) {
  const revenue = useCommercialModule('revenue');
  const operations = useCommercialModule('operations');
  const compliance = useCommercialModule('compliance');

  const phone = useMediaQuery(PHONE_QUERY);
  const sheetStatus = canConfigure ? <PropertySheetStatusCard propertyId={property.id} /> : null;

  const italian = requiresItalianCin(property.country);

  return (
    <div className="min-w-0 space-y-5 max-md:space-y-2.5">
      <div className="@container min-w-0">
        <div className="grid min-w-0 gap-5 max-md:gap-2.5 @4xl:grid-cols-2 @4xl:items-start">
          <div className="grid min-w-0 gap-5 max-md:gap-2.5">
            {nextStep}
            <PropertyBookingsCard property={property} canReadBookings={canReadBookings} canCreateBooking={canCreateBooking} />
            {revenue ? <PropertySuggestionsCard property={property} canWrite={canWrite} /> : null}
            {phone ? null : sheetStatus}
          </div>
          <div className="grid min-w-0 gap-5 max-md:gap-2.5">
            {operations ? <PropertyServicesCard propertyId={property.id} canRequest={canReadBookings} /> : null}
            {welcomeQr ? <WelcomeQrCard propertyId={property.id} propertyName={property.name} /> : null}
            {compliance && italian ? <PropertyPoliceCard property={property} canWrite={canWrite} /> : null}
            {italian ? <PropertyApeCard property={property} canWrite={canWrite} /> : null}
            {property.isInTicino ? <PropertyTicinoCard propertyId={property.id} /> : null}
            {phone ? sheetStatus : null}
          </div>
        </div>
      </div>
      <PropertyMoreDetails property={property} canWrite={canWrite} id={revenue ? undefined : PRICING_SECTION_ID} defaultOpen={openPricing && !revenue} />
    </div>
  );
}
