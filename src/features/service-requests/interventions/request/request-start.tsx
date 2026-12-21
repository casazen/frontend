import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { isFeatureEnabled } from '@/config/feature-flags';
import { PROPERTY_CREATE_PATH } from '@/features/properties/properties-paths';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { Booking, Property } from '@/types';
import type { WorkProofTemplate } from '@/types/service-request';
import { BOOKINGS_KEY, useBooking } from '@/queries/use-bookings';
import { workProofTemplateKey } from '@/queries/use-service-requests';
import { useProperties } from '@/queries/use-properties';
import { useServiceCategories } from '@/queries/use-service-categories';
import { INTERVENTIONS_PATH, marketplaceForPropertyPath, NO_PROPERTY } from '../paths';
import { dayForStay, REQUEST_WIZARD_ID, requestDefaults, requestStepSchemas, withoutProperty, type RequestValues } from './request-model';

export function entryKey(search: URLSearchParams) {
  const entry = new URLSearchParams();
  for (const field of ['propertyId', 'bookingId', 'type', 'date', 'supplierOrgId', 'serviceId', 'n']) {
    const value = search.get(field);
    if (value) entry.set(field, value);
  }
  const context = entry.toString();
  return context ? `${REQUEST_WIZARD_ID}?${context}` : REQUEST_WIZARD_ID;
}

export interface RequestStart {
  values: RequestValues;
  stay?: Booking;
  propertyList: readonly Property[] | null;
  allowWithoutProperty: boolean;
}

export function useRequestStart(search: URLSearchParams): { gate: ReactNode; start: RequestStart | null } {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const allowWithoutProperty = isFeatureEnabled(flags, 'serviceRequestWithoutProperty');
  const categories = useServiceCategories();
  const properties = useProperties({ mode: 'short' }, { fresh: true });
  const base = useMemo(() => requestDefaults(search, categories.data), [search, categories.data]);
  const propertyList = Array.isArray(properties.data) ? properties.data : null;
  const addressed = propertyList?.some((property) => property.id === base.values.propertyId);
  const linkedStay = useBooking(base.values.bookingId, { enabled: !!addressed });
  const propertyId = addressed
    ? base.values.propertyId
    : allowWithoutProperty && (withoutProperty(base.values.propertyId) || propertyList?.length === 0)
      ? NO_PROPERTY
      : propertyList?.length === 1 ? propertyList[0].id : '';
  const stay = addressed && linkedStay.data?.propertyId === propertyId && linkedStay.data.status !== 'Cancelled' ? linkedStay.data : undefined;
  const values: RequestValues = {
    ...base.values,
    propertyId,
    bookingId: stay?.id ?? '',
    day: stay && !search.has('date') ? dayForStay(stay.checkOutDate) : base.values.day,
  };
  const needsStay = !!base.values.bookingId && !!addressed;

  if (categories.isPending || properties.isPending || (needsStay && linkedStay.isPending)) {
    return { gate: <LoadingScreen message={t('requestWizard.loading')} className="h-auto flex-1" />, start: null };
  }

  if (categories.isError || properties.isError || (needsStay && linkedStay.isError)) {
    return {
      gate: (
        <ErrorState
          title={t('requestWizard.loadError')}
          error={categories.error ?? properties.error ?? linkedStay.error}
          onRetry={() => {
            if (categories.isError) void categories.refetch();
            if (properties.isError) void properties.refetch();
            if (needsStay && linkedStay.isError) void linkedStay.refetch();
          }}
        />
      ),
      start: null,
    };
  }

  if (propertyList !== null && propertyList.length === 0 && !allowWithoutProperty) {
    return {
      gate: (
        <EmptyState
          icon={Building2}
          title={t('requestWizard.noProperty.title')}
          description={t('requestWizard.noProperty.text')}
          action={{ label: t('requestWizard.noProperty.action'), href: PROPERTY_CREATE_PATH }}
        />
      ),
      start: null,
    };
  }

  if (base.values.bookingId && !stay) {
    return {
      gate: (
        <EmptyState
          icon={Building2}
          title={t('requestWizard.housekeeping.stayUnavailable')}
          description={t('requestWizard.housekeeping.stayRecovery')}
          action={{ label: t('interventions.title'), href: INTERVENTIONS_PATH }}
        />
      ),
      start: null,
    };
  }

  return { gate: null, start: { values, stay, propertyList, allowWithoutProperty } };
}


export function useRequestSchemas() {
  const queryClient = useQueryClient();
  return useMemo(() => requestStepSchemas(
    undefined,
    (propertyId, bookingId) =>
      queryClient.getQueryData<Booking[]>([BOOKINGS_KEY, { propertyId }])?.find((stay) => stay.id === bookingId) ?? queryClient.getQueryData<Booking>([BOOKINGS_KEY, bookingId]),
    (category) => queryClient.getQueryData<WorkProofTemplate | null>(workProofTemplateKey(category))?.proofKind,
  ), [queryClient]);
}

// The direct request is reached from the Marketplace, not from the list of the requests.
export function useServiceCrumbs(propertyId?: string | null) {
  const { t } = useTranslation();
  return [{ label: t('nav.marketplace'), to: marketplaceForPropertyPath(propertyId ?? undefined) }, { label: t('requestService.title') }];
}
