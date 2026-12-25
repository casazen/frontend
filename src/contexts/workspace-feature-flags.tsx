import { useMemo, type ReactNode } from 'react';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import type { AppContextKey } from '@/config/route-manifest';
import { FeatureFlagsContext } from './feature-flags-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { withoutAgents } from '@/config/feature-flags';
import { hasCommercialModule } from '@/features/onboarding/commercial-access';

export function WorkspaceFeatureFlags({ area, children }: { area: AppContextKey; children: ReactNode }) {
  const deployment = useFeatureFlags();
  const profile = useCommercialProfile();
  const effective = useMemo(() => {
    if (area === 'supplier' || area === 'admin') return deployment;
    const enabled = (module: string) => hasCommercialModule(profile, module);
    const flags = enabled('ai') ? deployment.flags : withoutAgents(deployment.flags);
    return {
      ...deployment,
      aiAccess: enabled('ai'),
      sdiAccess: enabled('sdi'),
      offerSdi: flags.sdiSubmission && profile?.separateSdi === true,
      flags: {
        ...flags,
        askActions: flags.askActions && enabled('ai'),
        marketingGuestInterestAi: flags.marketingGuestInterestAi && enabled('ai'),
        aiSupplierDiscovery: flags.aiSupplierDiscovery && enabled('ai'),
        guestPortalAutoReplies: flags.guestPortalAutoReplies && enabled('ai'),
        checkInAiDocumentReview: flags.checkInAiDocumentReview && enabled('ai'),
        aiTokenCredit: flags.aiTokenCredit && enabled('ai'),
        sdiQuota31: flags.sdiQuota31 && enabled('sdi'),
        sdiSendMetering: flags.sdiSendMetering && enabled('sdi'),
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
        sdiChannelChoice: flags.sdiChannelChoice && enabled('sdi'),
        sdiSubmission: flags.sdiSubmission && enabled('sdi'),
        routines: flags.routines && enabled('ai'),
        supplierRequestBackups: flags.supplierRequestBackups && enabled('operations'),
        portalChatCheckInLink: flags.portalChatCheckInLink && enabled('identification'),
        checkInIdentityVerification: flags.checkInIdentityVerification && enabled('identification'),
        touristTaxOnlinePayment: flags.touristTaxOnlinePayment && enabled('compliance'),
      },
    };
  }, [area, deployment, profile]);
  if (area === 'supplier') return <SupplierFlags>{children}</SupplierFlags>;
  return <FeatureFlagsContext.Provider value={effective}>{children}</FeatureFlagsContext.Provider>;
}

function SupplierFlags({ children }: { children: ReactNode }) {
  const deployment = useFeatureFlags();
  const plan = useSupplierPlan();
  const supplierAi = plan.isSuccess && plan.data.ai;
  const value = useMemo(() => ({ ...deployment, aiAccess: false, supplierAi }), [deployment, supplierAi]);
  return <FeatureFlagsContext.Provider value={value}>{children}</FeatureFlagsContext.Provider>;
}
