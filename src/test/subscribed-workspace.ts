import { commercialRouteAllowed, hasCommercialModule } from '@/features/onboarding/commercial-access';
import { buildDemoProfile } from '@/lib/demo-profile';

/** Profile of a subscribed workspace for isolated component tests that mount the UI without the authentication shell. */
const profile = buildDemoProfile('short-stay');

export const useCommercialProfile = () => profile;
export const useCommercialModule = (...modules: string[]) => modules.some(module => hasCommercialModule(profile, module));
export const useCommercialRouteAccess = () => (path: string) => commercialRouteAllowed(profile, path);
