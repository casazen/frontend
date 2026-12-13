import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { usePropertyRooms, useStayDiscounts } from '@/queries/use-listing-data';
import { usePropertyPhotoMeta, useSiteProfile } from '@/queries/use-site-profile';
import type { WizardListingSeed } from './property-wizard-model';

export function useWizardListingSeed(propertyId: string, enabled: boolean) {
  const revenue = useCommercialModule('revenue');
  const listing = useCommercialModule('channels', 'direct-booking');
  const target = enabled ? propertyId : undefined;
  const rooms = usePropertyRooms(target, { fresh: true });
  const stayDiscounts = useStayDiscounts(revenue ? target : undefined, { fresh: true });
  const siteProfile = useSiteProfile(listing ? target : undefined, { fresh: true });
  const photoMeta = usePropertyPhotoMeta(target, { fresh: true });

  const all = [rooms, photoMeta, ...(revenue ? [stayDiscounts] : []), ...(listing ? [siteProfile] : [])];
  const failed = all.find((query) => query.isError && query.data === undefined);
  const seed: WizardListingSeed | null =
    rooms.data && (!revenue || stayDiscounts.data) && (!listing || siteProfile.data) && photoMeta.data
      ? { rooms: rooms.data, stayDiscounts: revenue ? stayDiscounts.data ?? [] : [], siteProfile: listing ? siteProfile.data ?? null : null, photoMeta: photoMeta.data }
      : null;

  return {
    seed,
    failed: failed !== undefined,
    error: failed?.error ?? null,
    retry: () => {
      for (const query of all) if (query.isError) void query.refetch();
    },
  };
}
