import { supplierPlanMessages } from './supplier-plan-messages';
import serviceCatalogEs from './locales/service-catalog.es.json';
import serviceCatalogFr from './locales/service-catalog.fr.json';
import serviceCatalogDe from './locales/service-catalog.de.json';
import ross1000It from './locales/ross1000.it.json';
import ross1000En from './locales/ross1000.en.json';
import marketingIt from './locales/marketing.it.json';
import marketingEn from './locales/marketing.en.json';
import marketingHubIt from './locales/marketing-hub.it.json';
import marketingHubEn from './locales/marketing-hub.en.json';
import marketingViewerIt from './locales/marketing-viewer.it.json';
import marketingViewerEn from './locales/marketing-viewer.en.json';
import marketingGroupsIt from './locales/marketing-groups.it.json';
import marketingGroupsEn from './locales/marketing-groups.en.json';
import marketingMediaIt from './locales/marketing-media.it.json';
import marketingMediaEn from './locales/marketing-media.en.json';
import marketingMetaIt from './locales/marketing-meta.it.json';
import marketingMetaEn from './locales/marketing-meta.en.json';
import marketingTemplatesIt from './locales/marketing-templates.it.json';
import marketingTemplatesEn from './locales/marketing-templates.en.json';
import marketingSocialIt from './locales/marketing-social.it.json';
import marketingSocialEn from './locales/marketing-social.en.json';
import { askMessages } from './ask-messages';
import { todayMessages } from './today-messages';
import { panelMessages } from './panel-messages';
import { panelGuestMessages } from './panel-guest-messages';
import { panelLawMessages } from './panel-law-messages';
import { panelReplyMessages } from './panel-reply-messages';
import { panelBusinessMessages } from './panel-business-messages';
import { automationMessages } from './automation-messages';
import { ownerMandateWizardMessages } from './owner-mandate-messages';
import onboardingAccessIt from './locales/it-onboarding-access.json';
import onboardingAccessEn from './locales/en-onboarding-access.json';
import it from './locales/it.json';
import en from './locales/en.json';
import ownerSetupIt from './locales/property-owner-it.json';
import ownerSetupEn from './locales/property-owner-en.json';
import { listingAiIt, listingAiEn } from './listing-ai';
import propertySetupIt from './locales/property-setup.it.json';
import propertySetupEn from './locales/property-setup.en.json';
import { storefrontChatMessages } from './storefront-chat-messages';
import { userRemovalMessages } from './user-removal-messages';
import priceEstimateIt from './locales/price-estimate.it.json';
import priceEstimateEn from './locales/price-estimate.en.json';

export const APP_RESOURCES = {
  es: { catalog: serviceCatalogEs },
  fr: { catalog: serviceCatalogFr },
  de: { catalog: serviceCatalogDe },
  it: { catalog: it.serviceCatalog, translation: {
    ...onboardingAccessIt,
    supplierPlan: supplierPlanMessages.it,
    ask: askMessages.it,
    ...todayMessages.it,
    panels: { ...panelMessages.it, ...panelGuestMessages.it, ...panelLawMessages.it, ...panelReplyMessages.it, ...panelBusinessMessages.it },
    ...automationMessages.it,
    ...it,
    marketingStudio: marketingIt,
    marketingHub: marketingHubIt,
    marketingViewer: marketingViewerIt,
    marketingGroups: marketingGroupsIt,
    marketingMedia: marketingMediaIt,
    marketingMeta: marketingMetaIt,
    marketingTemplates: marketingTemplatesIt,
    marketingSocial: marketingSocialIt,
    listingAi: listingAiIt,
    propertySetup: propertySetupIt,
    userRemoval: userRemovalMessages.it,
    storefrontChat: storefrontChatMessages.it,
    propertyWizard: { ...it.propertyWizard, ...ownerSetupIt.propertyWizard },
    apiErrors: { ...it.apiErrors, codes: {
      ...it.apiErrors.codes,
      auth0ManagementTokenFailed: userRemovalMessages.it.tokenFailed,
      auth0ManagementCredentialsRejected: userRemovalMessages.it.credentialsRejected,
      auth0DeleteNotAllowed: userRemovalMessages.it.deleteNotAllowed,
    } },
    ...priceEstimateIt,
    ross1000: ross1000It,
    ownerMandate: { ...it.ownerMandate, wizard: ownerMandateWizardMessages.it },
  } },
  en: { catalog: en.serviceCatalog, translation: {
    ...onboardingAccessEn,
    supplierPlan: supplierPlanMessages.en,
    ask: askMessages.en,
    ...todayMessages.en,
    panels: { ...panelMessages.en, ...panelGuestMessages.en, ...panelLawMessages.en, ...panelReplyMessages.en, ...panelBusinessMessages.en },
    ...automationMessages.en,
    ...en,
    marketingStudio: marketingEn,
    marketingHub: marketingHubEn,
    marketingViewer: marketingViewerEn,
    marketingGroups: marketingGroupsEn,
    marketingMedia: marketingMediaEn,
    marketingMeta: marketingMetaEn,
    marketingTemplates: marketingTemplatesEn,
    marketingSocial: marketingSocialEn,
    listingAi: listingAiEn,
    propertySetup: propertySetupEn,
    userRemoval: userRemovalMessages.en,
    storefrontChat: storefrontChatMessages.en,
    propertyWizard: { ...en.propertyWizard, ...ownerSetupEn.propertyWizard },
    apiErrors: { ...en.apiErrors, codes: {
      ...en.apiErrors.codes,
      auth0ManagementTokenFailed: userRemovalMessages.en.tokenFailed,
      auth0ManagementCredentialsRejected: userRemovalMessages.en.credentialsRejected,
      auth0DeleteNotAllowed: userRemovalMessages.en.deleteNotAllowed,
    } },
    ...priceEstimateEn,
    ross1000: ross1000En,
    ownerMandate: { ...en.ownerMandate, wizard: ownerMandateWizardMessages.en },
  } },
};
