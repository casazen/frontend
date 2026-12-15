import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { hasCommercialModule } from '@/features/onboarding/commercial-access';

export function useDirectPublishingOnly() {
  const profile = useCommercialProfile();
  return hasCommercialModule(profile, 'social') && !hasCommercialModule(profile, 'crm');
}

export function metaPlatform(channel: string) {
  return channel === 'facebook' || channel === 'instagram';
}
