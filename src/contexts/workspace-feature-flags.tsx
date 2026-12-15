import { useMemo, type ReactNode } from 'react';
import type { AppContextKey } from '@/config/route-manifest';
import { FeatureFlagsContext } from './feature-flags-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { hasCommercialModule } from '@/features/onboarding/commercial-access';

export function WorkspaceFeatureFlags({ area, children }: { area: AppContextKey; children: ReactNode }) {
  const deployment = useFeatureFlags();
  const profile = useCommercialProfile();
  const effective = useMemo(() => {
    if (area === 'supplier' || area === 'admin') return deployment;
    const enabled = (module: string) => hasCommercialModule(profile, module);
    const flags = deployment.flags;
    return {
      ...deployment,
      flags: {
        ...flags,
        octorateConnector: flags.octorateConnector && enabled('channels'),
        siteEmbed: flags.siteEmbed && enabled('direct-booking'),
        otaPartnerApi: flags.otaPartnerApi && enabled('channels'),
        crmMarketing: flags.crmMarketing && enabled('crm'),
        marketingSocialHub: flags.marketingSocialHub && (enabled('social') || enabled('crm')),
        marketingSocialPublishing: flags.marketingSocialPublishing && (enabled('social') || enabled('crm')),
        marketingMediaLibrary: flags.marketingMediaLibrary && enabled('crm'),
        institutionalSenderSettings: flags.institutionalSenderSettings && enabled('compliance'),
        guestRegistrationRegimes: flags.guestRegistrationRegimes && enabled('compliance'),
        messageTranslationAi: flags.messageTranslationAi && enabled('ai'),
        complianceTrafficLight: flags.complianceTrafficLight && enabled('compliance'),
        messageAssistant: flags.messageAssistant && enabled('ai'),
        fiscalDocumentIssuance: flags.fiscalDocumentIssuance && profile?.workspaceSubscriptionActive === true,
        octorateDocumentImport: flags.octorateDocumentImport && enabled('fiscal'),
        ownerInvoicing: flags.ownerInvoicing && enabled('fiscal'),
        accountantPackage: flags.accountantPackage && enabled('fiscal'),
        sdiChannelChoice: flags.sdiChannelChoice && profile?.workspaceSubscriptionActive === true,
        sdiSubmission: flags.sdiSubmission && profile?.workspaceSubscriptionActive === true,
        routines: flags.routines && enabled('ai'),
        supplierRequestBackups: flags.supplierRequestBackups && enabled('operations'),
        portalChatCheckInLink: flags.portalChatCheckInLink && enabled('identification'),
        checkInIdentityVerification: flags.checkInIdentityVerification && enabled('identification'),
        touristTaxOnlinePayment: flags.touristTaxOnlinePayment && enabled('compliance'),
      },
    };
  }, [area, deployment, profile]);
  return <FeatureFlagsContext.Provider value={effective}>{children}</FeatureFlagsContext.Provider>;
}
