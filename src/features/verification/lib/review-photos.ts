import { isFeatureEnabled, type FeatureFlags } from '@/config/feature-flags';

export function reviewPhotosOn(flags: Partial<FeatureFlags> | undefined): boolean {
  return (
    isFeatureEnabled(flags, 'checkInIdentityVerification') &&
    isFeatureEnabled(flags, 'checkInIdentitySelfHosted') &&
    isFeatureEnabled(flags, 'checkInIdentityReviewEvidence')
  );
}
