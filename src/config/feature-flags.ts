const DEPENDENT_AGENT_FLAGS = [
  'agentBuilder',
  'agentScripts',
  'agentWebhooks',
  'agentFlowUpdates',
  'agentMemory',
  'agentImprovement',
  'agentBuilderSkill',
  'agentDistillation',
  'automationSuggestions',
  'agentMcp',
  'agentBrowser',
  'agentSpidAccess',
] as const;

export type FeatureFlagKey =
  | 'demoWorkspaces'
  | 'demoBookingSite'
  | 'otaPartnerApi'
  | 'octorateConnector'
  | 'octorateOnboarding'
  | 'institutionalSenderSettings'
  | 'aiSupplierDiscovery'
  | 'rliProvider'
  | 'eSignProvider'
  | 'supplierOnlinePayments'
  | 'serviceWorkProof'
  | 'serviceRequestPhotos'
  | 'serviceDisputeEvidence'
  | 'serviceDisputeAiTriage'
  | 'supplierShowcaseBooking'
  | 'concordatoFacile'
  | 'supplierRequestBackups'
  | 'serviceRequestWithoutProperty'
  | 'supplierCoverageAreas'
  | 'agencyTier'
  | 'crmMarketing'
  | 'marketingGuestInterestAi'
  | 'marketingContentStudio'
  | 'marketingSocialPublishing'
  | 'marketingImportConfirmation'
  | 'marketingCampaignViewer'
  | 'marketingAudienceInsights'
  | 'marketingAllHomes'
  | 'marketingMediaLibrary'
  | 'marketingEmailTemplates'
  | 'marketingSocialHub'
  | 'guestPortal'
  | 'bookingFlowAgreedTimes'
  | 'onSiteRequestInlineLookup'
  | 'guestPortalAutoReplies'
  | 'guestPortalSupplierServices'
  | 'guestPortalRedesign'
  | 'guestExtrasPayAfterApproval'
  | 'guestExtraRequestInbox'
  | 'guestExtrasCart'
  | 'complianceTrafficLight'
  | 'guestRegistrationRegimes'
  | 'messageTranslationAi'
  | 'messageAssistant'
  | 'assistantAutoSend'
  | 'assistantHouseGuideKnowledge'
  | 'whatsAppHub'
  | 'fiscalDocumentIssuance'
  | 'octorateDocumentImport'
  | 'ownerInvoicing'
  | 'accountantPackage'
  | 'platformFiscalAutomation'
  | 'subscriptionInAppPayments'
  | 'designPartnerProgram'
  | 'sdiSubmission'
  | 'sdiChannelChoice'
  | 'taxReportingExports'
  | 'routines'
  | 'purgeDocumentsAfterReceipt'
  | 'portalChatCheckInLink'
  | 'guestContactInfo'
  | 'touristTaxOnlinePayment'
  | 'checkInFollowUp'
  | 'scheduledArrivalAccess'
  | 'checkInIdentityVerification'
  | 'checkInIdentitySelfHosted'
  | 'checkInIdentityAutoApproval'
  | 'checkInIdentityReviewEvidence'
  | 'identityOperatorWorkbench'
  | 'checkInAiDocumentReview'
  | 'scheduledMessages'
  | 'whiteLabelHost'
  | 'auth0HostSync'
  | 'siteEmbed'
  | 'ownerCloseDeadlineAlerts'
  | 'askActions'
  | 'staySupplements'
  | 'paymentRecovery'
  | 'ownerMandateRepresentation'
  | 'ownerSettlementRules'
  | 'checkInSoftOptIn'
  | 'staffConsole'
  | 'base31Checkout'
  | 'aiTokenCredit'
  | 'guestGuideMedia'
  | 'octorateBillingSync'
  | 'octorateTestScenarios'
  | 'octorateWebhookHmac'
  | 'octorateWebhookSubscriptions'
  | 'publicExactPosition'
  | 'sdiQuota31'
  | 'sdiSendMetering'
  | 'seoSignupCta'
  | 'supplierRequestAutoCancel'
  | 'ticinoNotificationAlerts'
  | 'supplierDelegatedAccess'
  | 'unifiedNavigation'
  | 'plannerCompact'
  | 'bookingWorkspace'
  | 'stayJourney'
  | 'checkinQueue'
  | 'ownerBookingNet'
  | 'propertyAccessFields'
  | 'longRentInternal'
  | 'bookingDeposits'
  | 'bookingDueDates'
  | 'plannerDragMove'
  | 'bookingGuestSlots'
  | 'inboxTwoColumns'
  | 'dashboardQueues'
  | 'ownerPortalLayout'
  | 'supplierPortalLayout'
  | 'planCatalogV38'
  | 'paymentLedgerTotals'
  | 'orgOverviewDetails'
  | 'memberLastAccess'
  | 'paymentDetailPanels'
  | 'guestListInsights'
  | 'publicSiteTokens'
  | 'propertyGeneralDetails'
  | 'marketplaceQuoteRequest'
  | 'supplierRatings'
  | 'interventionPayer'
  | 'paymentReceivables'
  | 'dashboardPlanner'
  | 'dashboardTodayCards'
  | 'routineProposals'
  | 'routineStayChanges'
  | 'routineCases'
  | 'reportsSuite'
  | 'dashboardCleaningAssign'
  | 'hostTaskAutomation'
  | 'ownerMonthlyStatement'
  | 'propertyStartingValues'
  | 'bookingLabels'
  | 'revenueStrategy'
  | 'ownerPortalVisibility'
  | 'complianceWorkbench'
  | 'checkoutOnePage'
  | 'agentEngine'
  | 'agentObservability'
  | (typeof DEPENDENT_AGENT_FLAGS)[number];

export type FeatureFlags = Record<FeatureFlagKey, boolean>;

/** Used while the flags load and when they cannot be read: every flag off (fail closed). */
export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  otaPartnerApi: false,
  demoWorkspaces: false,
  demoBookingSite: false,
  /**
   * The channel manager connector (backend `OctorateConnector`, ADR-023, E02/F01), off until the sandbox is validated: on in the test
   * environment only once the callback page is registered with the channel manager, unset in production. While it is off the wizard
   * «Collega i tuoi canali» (`/app/short-rent/integrations/channel-manager`) does not exist: its address leads to the home of the area, and the
   * backend answers 404 to every endpoint it reads.
   */
  octorateConnector: false,
  /**
   * The activation of CasaZen with Octorate (backend `OctorateOnboarding`, epic E10), off until the product owner turns it on: the plan
   * «Inizia con CasaZen» of eleven parts, the connected path on the home and the next step offered at the end of a wizard, the status
   * of the six flows and the bulk configuration of an agency. While it is off the plan page (`/app/short-rent/onboarding`) does not
   * exist (its address leads to the home of the area), the home and the wizards show nothing of the path, and the backend answers 404 to
   * every endpoint of the epic but the checklist of the activation.
   */
  octorateOnboarding: false,
  institutionalSenderSettings: false,
  aiSupplierDiscovery: false,
  /**
   * LT-01 / D15: RLI filing through a provider, off. The lease page does not read it: it offers the provider only when
   * the RLI checklist says `providerFilingAvailable` (flag on and a configured provider); otherwise manual registration.
   */
  rliProvider: false,
  /**
   * LT-02 / D15: contract signature through an e-signature provider, off (no provider client exists yet). The lease page
   * does not read it: it offers the provider only when `GET /leases/:id/signers` says `providerSigningAvailable` (flag on
   * and a configured provider); otherwise the contract is signed offline (download, sign, upload with the stipula date).
   */
  eSignProvider: false,
  supplierOnlinePayments: false,
  serviceWorkProof: false,
  serviceRequestPhotos: false,
  serviceDisputeEvidence: false,
  serviceDisputeAiTriage: false,
  supplierShowcaseBooking: false,
  /**
   * ConcordatoFacile, the partner that prepares a canone concordato contract (backend `ConcordatoFacile`): on in the test environment,
   * off in production until CasaZen confirms the trial run and the privacy framework to ConcordatoFacile. While it is off the card
   * «Parto da zero» of a new canone concordato is disabled («disponibile a breve») and its address shows the question again; «Ho già il
   * contratto e i documenti» does not depend on it. It also sends the page of payment `/app/long-rent/leases/:id/guided-contract` (and
   * its old address `/concordatofacile`) back to the contract (CF-FIX), leaves the block of a draft made for the partner on the sheet of
   * the contract with its button off and the line «not available yet» (CF-FLOW), and makes the upload page opened from the partner's
   * button (`?practice=`) fall back to choosing the contract (the backend answers 404 to the lookup).
   */
  concordatoFacile: false,
  /**
   * SP-BKP: a host's request goes to the supplier it chose and, at the same moment, to up to three backup suppliers (backend
   * `SupplierRequestBackups`): off until the product owner turns it on in the test environment. It only decides whether the host is offered
   * the choice (the switch of «Interventi» in the settings and the one of the request); a group that exists is always shown, whatever the
   * flag says, because the server follows it to its end.
   */
  supplierRequestBackups: false,
  /**
   * A host's request for a service without a property, and so without a stay (backend `ServiceRequestWithoutProperty`): off until the
   * product owner turns it on. While it is off the request asks for a property as before; a request without one that already exists is
   * always shown, with «Senza immobile» and the place the host wrote.
   */
  serviceRequestWithoutProperty: false,
  /**
   * A supplier's work zone can also be whole regions or a radius around a comune (backend `SupplierCoverageAreas`): off until the product
   * owner turns it on. While it is off the profile offers the comuni only, as before, and the API ignores regions and radii when matching.
   */
  supplierCoverageAreas: false,
  /**
   * The agency plan (backend `AgencyTier`, ADR-010): owners' statements, wire transfers to the owners, withholding tax, internal staff
   * activities and trusted suppliers. Off until the product owner turns it on, and even then the backend answers only an org on the
   * Agency plan whose role holds the agency permission. While it is off the pages that read those endpoints («Ritenute d'acconto» and
   * «Bonifici proprietari» of the administration, «Fornitori fidati» of short rents, «Rendiconti» and «Attività» of the agency)
   * are in no menu and their addresses lead to the home of the area: before, they were shown to everyone and their first
   * read answered 403, which sent the whole app to the no-access page.
   */
  agencyTier: false,
  /**
   * The CRM and marketing module (backend `CrmMarketing`, E07): the guest profiles, the segments, the campaigns, the automations and their
   * menu entries, off until the product owner turns it on. While it is off their pages are in no menu and their addresses lead to the home
   * of the area; the social page has its own flag and keeps the entry «Marketing». The pages the e-mails link to (the consent, the
   * confirmation, the unsubscribe and the welcome pages) are never behind it: an e-mail already sent must keep working.
   */
  crmMarketing: false,
  marketingGuestInterestAi: false,
  /**
   * The content studio of the campaigns (backend `MarketingContentStudio`): the AI writes richer e-mails and posts (title, preview line, button,
   * hashtags, the property's photos), the host sees them as the guest will (the e-mail drawn by the server, the post in an Instagram, Facebook or
   * LinkedIn frame) and changes them by hand, in a visual editor or with further prompts, with every version kept. Off until the product owner
   * turns it on; while it is off the studio buttons are not shown and the backend answers 404.
   */
  marketingContentStudio: false,
  /**
   * The publication of the studio's posts on the host's Instagram, Facebook and LinkedIn pages through the provider (backend
   * `MarketingSocialPublishing`, which needs `MarketingContentStudio` too). Off until the provider contract and its data processing terms are
   * in place: while it is off the «Pubblica» tab is not shown and the backend answers 404.
   */
  marketingSocialPublishing: false,
  /**
   * The confirmation e-mail asked for a whole imported list at once (backend `MarketingImportConfirmation`, which needs `CrmMarketing` too): each
   * imported address with a declared consent or soft opt-in, never asked, gets one message, up to a daily limit of the org. It writes to people
   * who never asked, so it stays off until the legal review of its text and of the lists it is used on; while it is off the button «Chiedi la
   * conferma agli importati» is not shown and the backend answers 404.
   */
  marketingImportConfirmation: false,
  /**
   * The page of a campaign (backend `MarketingCampaignViewer`, which needs `CrmMarketing` and `MarketingContentStudio`): the e-mail drawn by the
   * server as the guest receives it, the timeline, the audience counted at the send and the actions its status allows. Off until the product
   * owner turns it on; while it is off the campaigns keep the card of the list and `/app/short-rent/crm/campaigns/:campaignId` leads to the home.
   */
  marketingCampaignViewer: false,
  /**
   * Why a group reaches who it reaches (backend `MarketingAudienceInsights`, which needs `CrmMarketing`): the reasons each guest is or is not
   * reachable, the members of a group and the groups kept up to date by the system. While it is off the groups page is the one of today and
   * `/app/short-rent/crm/segments/:segmentId` leads to the home.
   */
  marketingAudienceInsights: false,
  /**
   * Contents for all the homes («Tutte le case», backend `MarketingAllHomes`): an e-mail, a newsletter or a post about the whole portfolio, offered
   * only to who reaches the whole org, and the search of the events by comune. While it is off the choice is not shown and the backend refuses a
   * content without a home.
   */
  marketingAllHomes: false,
  /**
   * The org's own images for the studio (backend `MarketingMediaLibrary`): uploads, promotional graphics drawn in the browser and photos of the
   * place with their credit. While it is off the studio offers the photos of the homes only.
   */
  marketingMediaLibrary: false,
  /**
   * The e-mail templates by theme (backend `MarketingEmailTemplates`): preset templates and the org's own, written by hand or by the AI, from
   * which an e-mail starts, and the «Modelli» tab of «Marketing» (`/app/short-rent/crm/templates`, with `crmMarketing` and `marketingContentStudio`).
   * While it is off an e-mail starts from a blank text and the tab is in no menu.
   */
  marketingEmailTemplates: false,
  /**
   * The «Social» page of «Marketing» (backend `MarketingSocialHub`): the connected accounts, the posts and their calendar, and the
   * step-by-step creation of a post or an ad. While it is off the page is in no menu, `/app/short-rent/crm/social` leads to the home and posts are
   * created in the window of the campaigns page.
   */
  marketingSocialHub: false,
  guestPortal: false,
  bookingFlowAgreedTimes: false,
  onSiteRequestInlineLookup: false,
  guestPortalAutoReplies: false,
  guestPortalSupplierServices: false,
  /** The redesigned guest portal: photos of the house, the checklist of the stay, badges on the navigation and the extras page with payment deadlines. */
  guestPortalRedesign: false,
  /** Extras that need the host's approval are paid only once approved, within the deadline of the backend; the card is not held while the host decides. */
  guestExtrasPayAfterApproval: false,
  // Mirrors the backend flag `GuestExtraRequestInbox`, which answers 404 to the inbox endpoints while it is off.
  guestExtraRequestInbox: false,
  // Mirrors the backend flag `GuestExtrasCart`: its cart endpoints answer 404 while it is off, so each extra is paid on its own.
  guestExtrasCart: false,
  /**
   * The compliance traffic light (backend `ComplianceTrafficLight`, E03/F02/US01/T03): a light for each obligation, and the coverage report of the
   * proofs of a period (`GET /api/compliance/report` and its export, which answer 404 while it is off). Off until the product owner turns it on. The
   * page of the proofs (`/app/short-rent/alloggiati/reports`) offers its summary («Riepilogo») only while it is on: off, it is the archive of the proofs
   * alone, which does not depend on it.
   */
  complianceTrafficLight: false,
  /**
   * The regimes of the registration of the guests (backend `GuestRegistrationRegimes`, E29/F02/US01/T01, NF-125, decisions D5 and D12), off until the product owner has read what the catalog says of
   * each canton and on in the test environment only: what Italy and each of the 26 cantons ask, how sure the sources are, what CasaZen does for it and the host's own answer where the sources do not
   * settle it (`GET` and `PUT api/properties/{id}/guest-registration`, which answer 404 while it is off). It decides what a property in Switzerland shows: with it on the card «Notifica degli ospiti
   * nel tuo cantone» is in the tab «Documenti e adempimenti» (it carries the field of the structure number of Ticino and what is still missing), in the step «Notifica degli ospiti» of the activation of the
   * property and in the last step of «Aggiungi immobile», and the general guidance «Registrazione in Svizzera» is no longer drawn. While it is off nothing changes: that guidance is what a Swiss property shows
   * and nothing asks the server. What a property lacks to be notified (its municipality, in Ticino its structure number) and the part «Notifica degli ospiti» of the plan «Inizia con CasaZen» do not depend on it.
   */
  guestRegistrationRegimes: false,
  /**
   * The assistant of the guests' messages (backend `MessageAssistant`, E05/F05, NF-66, NF-67, PO-08, PO-09), off until the product owner turns it on: what a guest
   * writes is personal data and the AI provider is an external sub-processor, so the privacy notice and the processing agreement of PO-09 come first. While it is
   * off the draft panel of the conversation and the page of its settings (`/app/short-rent/settings/assistant`, in «Altro») do not exist: the address leads to the
   * home of the area, nothing asks the server and the backend answers 404 to every endpoint of the assistant. Even with the flag on, an organization is served only
   * after it switches its own assistant on in its rules, and a draft is never sent without the host's approval.
   */
  messageTranslationAi: false,
  messageAssistant: false,
  /**
   * The assistant answers alone (backend `AssistantAutoSend`): with it on, the rules of the organization and of each property get the switch of the automatic send and
   * its threshold of confidence. A draft is sent without a person only when the switch is on and its confidence reaches the threshold; sensitive situations, urgent
   * messages, the hours outside the window and sources that disagree always stay drafts.
   */
  assistantAutoSend: false,
  /** The house guide as a source of the assistant (backend `AssistantHouseGuideKnowledge`), with the places where it disagrees with the listing and the choice of the right value. */
  assistantHouseGuideKnowledge: false,
  whatsAppHub: false,
  fiscalDocumentIssuance: false,
  /**
   * The import of the documents the channel manager issued (backend `OctorateDocumentImport`, E06/F03/US02/T01, NF-84, FIS-04, D19), off until the documents list is proven on a structure
   * with the invoice module. It gates the import job and `GET api/fiscal/documents/{id}/octorate-pdf` (404 while it is off, as while `octorateConnector` is). With `fiscalDocumentIssuance` it
   * decides whether the page of the fiscal documents exists, and on its own whether an imported document has a PDF button.
   */
  octorateDocumentImport: false,
  /**
   * The invoices of the property manager to the owners (backend `OwnerInvoicing`, E14/F01/US01/T01, NF-114, D9, D15), off until the accountant confirms the ⚖ choices (R4, I10, I11) and on in the test environment
   * only. While it is off the panel «Fattura del PM» of the statement and the page «Fatture ai proprietari» (`/app/account/owner-invoices`) do not exist: the panel is not drawn, nothing
   * asks the server, the page has no entry in the menu and its address leads to the home of the area. The backend answers 404 to every endpoint of the invoices while it is off.
   * The same flag decides who holds the accounts of the portals (`PUT api/billing-setup/channels`, `api/billing-setup/channel-account-holders`, which answer 404 while it is off, and the section
   * `channels` of the billing setup then shows no values): the step «Commissioni dei canali» of the wizard «Fatturazione» keeps the account holders out and says that they are not available
   * yet; the commission rules of the portals do not depend on it.
   */
  ownerInvoicing: false,
  /**
   * The package of the accountant and the summary of the agency (backend `AccountantPackage`, E15/F01/US01/T01, NF-101, NF-115), off until the product owner turns it on in the test environment.
   * While it is off the page «Commercialista» (`/app/short-rent/accountant`, a tab of Incassi next to Report) does not exist: the tab is not there, its address leads to the home of the area,
   * nothing asks the server and the backend answers 404 to both endpoints of the package. The optional step «Commercialista» of the wizard «Fatturazione» (the address of the accountant, the monthly
   * send and the test send, E15/F02/US02/T01) is behind it too: off, the wizard has no such step and does not read the settings of the send.
   */
  accountantPackage: false,
  /**
   * The sending of the Italian electronic invoices to the SDI through the channel CasaZen has (backend `SdiSubmission`, E17/F01/US02, E17/F03/US01/T02, NF-116, NF-86, D13, D15), off until the product owner turns it on in the test
   * environment together with the credentials of the channel. While it is off nothing changes: the SDI panel of the detail of a document (the state, «Invia», «Dichiara inviato a mano», the reason of a rejection and the guided
   * correction) and the step «Invio allo SDI» of the wizard «Fatturazione» do not exist, and the backend answers 404 to the submission, the declaration and the correction. The state of a document towards the SDI
   * is still the one the list always showed. The self-billed invoices (TD17) do not depend on it, except for the correction of one the SDI rejected («Correggi e rimanda») and the closing of its replacement draft («Chiudi come non più dovuta»): they are behind `fiscalDocumentIssuance`.
   */
  sdiSubmission: false,
  platformFiscalAutomation: false,
  /**
   * Paying the open invoices of the CasaZen subscription and saving the card inside CasaZen (backend `SubscriptionInAppPayments`), off until the product owner turns it on in the test environment.
   * The card is typed in the Stripe Payment Element, so its data never reaches CasaZen. While it is off every payment entry point keeps opening the Stripe portal and the backend answers 404 to
   * `api/billing/payment` and `api/supplier/billing/payment`. The portal stays the place to cancel the subscription and to change the plan.
   */
  subscriptionInAppPayments: false,
  /**
   * The Design Partner code at signup (backend `DesignPartnerProgram`): in the payment step of the Base signup a valid code gives 30% off for 36 months and adds the partner packages
   * (AI up to 10 million tokens, SDI up to 300 documents per VAT number) to the chosen modules. While it is off the field does not exist and the backend answers 404 to the check.
   */
  designPartnerProgram: false,
  /**
   * The channel of each organization's electronic invoices to the SDI (backend `SdiChannelChoice`, decision of the product owner of 2026-12-04), off until the product owner turns it on in the test environment.
   * CasaZen pays its intermediary for every file it sends, so it sends only for an organization that chose its channel (the cost is in the subscription); every other organization uploads the XML to its own
   * service and declares it sent. While it is off nothing changes: the step «Invio allo SDI» of the wizard «Fatturazione» has no choice, the SDI panel of a document is the one of `sdiSubmission`, the page
   * «Consumi SDI» of the staff console does not exist, and the backend answers 404 to `api/fiscal/sdi/channel` and `api/admin/sdi-usage`. It matters only with `sdiSubmission` on.
   */
  sdiChannelChoice: false,
  /**
   * The Italian tax exports and checks of the property manager as withholding agent (backend `TaxReportingExports`, E18/F01/US02, E18/F01/US03, NF-117, D15), off until the product owner turns it on in the test environment
   * and the accountant has confirmed the ⚖ choices I6, I7, I8 and T2. While it is off nothing changes: the exports of the Certificazione Unica (CSV, Excel, the draft «prospetto» of each owner), of the 770 and of the
   * communication of the short-let contracts, the section of the stays of a company tenant with its decision (and the button «Decidi» of that «Da fare»), the number of apartments an owner lets outside the agency with the
   * warning «impresa presunta» on the owner's financial page, and the withholding and the CU of the year in the owner portal are not drawn, nothing asks the server and the backend answers 404 to every one of those endpoints
   * (the owner portal answers its empty summary). The export of the F24 data of a month is not behind it (the backend does not gate it), and the payout dialog does not read it: the facts of a payout are always the ledger's.
   */
  taxReportingExports: false,
  routines: false,
  /**
   * The deletion of the photos of the guests' documents once an archived Alloggiati receipt covers their stay (backend `PurgeDocumentsAfterReceipt`, E20/F02/US01/T02, NF-121, decision O4), off until
   * the product owner turns it on in the test environment: the deletion cannot be undone, so it is switched on in production only after the test has shown it. It decides nothing about the receipt
   * itself: this client only reads it to tell the host, before saving a receipt and after, that the photos of the documents of the stays it covers will be deleted. The data of the guests are never
   * touched by it. While it is off nothing changes: the dialog of the receipt says nothing about a deletion.
   */
  purgeDocumentsAfterReceipt: false,
  /**
   * The check-in link of a stay from a portal that has no e-mail address goes to the guest in the reservation chat of the portal (backend `PortalChatCheckInLink`, E23/F01, NF-122,
   * decision O10), off until the product owner turns it on in the test environment: the chat of the channel manager needs a permission that is not given everywhere yet. Like the backend, it
   * works only while `octorateConnector` is on too: the delivery runs only then (`CheckInLinkDeliveryService`), and what the server records with the connector off is not for a screen. While it
   * is off (or the connector is, or `guestContactInfo` too) the guest panel of a booking shows nothing of the delivery of the link, nothing asks the server for it, and the check-in link
   * stays what it was: an e-mail, or a link the host copies. With the connector and the flag on the panel says where the link stands (sent, waiting for the chat, waiting for the conversation,
   * failed) and offers «Copia link».
   */
  portalChatCheckInLink: false,
  guestContactInfo: false,
  /**
   * The tourist tax paid online in the guest check-in (backend `TouristTaxOnlinePayment`, E25/F01, NF-119, decision O12), off until the product owner turns it on in the test
   * environment. It decides whether the guest page asks for the tax of the stay (`GET api/public/checkin/{token}/tourist-tax`) and may show the step «Tassa di soggiorno»; the backend
   * adds that a guest pays only where the organization turned its own setting on and its account takes payments (409 otherwise: the page then has no such step). While it is off the guest page
   * is the page it always was, nothing asks the server about the tax, and the backend answers 404 to its endpoints and sends no `collection` block to the host (the tax step of the host
   * wizard then shows no state of the collection).
   */
  touristTaxOnlinePayment: false,
  /**
   * The identity verification of the guest check-in (backend `CheckInIdentityVerification`, E03/F04, E22, NF-24, NF-50), off until the product owner turns it on in the test environment. The guest
   * page does not read it (it follows what the check-in link says, `identityVerification`); it decides what the host sees: the card «Verifica dell'identità» of the organization settings, the
   * video call of the verification queue (and the new words next to it) and the QR of the door in the property QR page. The page of the door (`/checkin/porta/:doorToken`) exists only while it is on.
   * While it is off nothing changes: the settings page, the queue and the QR page are the ones they always were, nothing asks the server, and the backend answers 404 to every call of the identification.
   */
  checkInIdentityVerification: false,
  checkInFollowUp: false,
  scheduledArrivalAccess: false,
  /**
   * The self-hosted identity verification (backend `CheckInIdentitySelfHosted`, E70-E74, NF-188..NF-199, decision D3), off until the product owner turns it on in the test environment, and only together with
   * `checkInIdentityVerification` (alone it does nothing). The guest page does not read it: it follows `selfHosted` of the identity state the check-in link carries (the opening of the step, the choice between
   * the automatic check and a person, the assisted path on every step). It decides what the host sees: the segments of the verification in the card «Verifica dell'identità» of the settings (property × document
   * format × browser, in observation, automatic or suspended). While it is off nothing changes: the card is the one it always was, nothing asks the server for the segments, and the backend answers 404 to them.
   */
  checkInIdentitySelfHosted: false,
  /**
   * The platform permission to approve a guest's identity automatically (backend `CheckInIdentityAutoApproval`, NF-194, decision D4), off until a segment is qualified. It works only with `checkInIdentitySelfHosted`
   * and `checkInIdentityVerification` on. No screen decides anything with it: the segments say whether it is on (`autoApprovalEnabled`), and the card tells the host that nothing approves by itself while it is off. The key
   * exists so that every flag the server publishes is typed here.
   */
  checkInIdentityAutoApproval: false,
  /**
   * The minimal evidence kept for the person who reviews a verification (backend `CheckInIdentityReviewEvidence`, NF-195, decision D9), off by default. It works only with `checkInIdentitySelfHosted` and
   * `checkInIdentityVerification` on. With the three on, the Check-in online tab of a booking and the verification queue show the photos to compare, and the operator's choice deletes them.
   */
  checkInIdentityReviewEvidence: false,
  /**
   * The operator's workbench of the identity verifications (backend `IdentityOperatorWorkbench`), off by default. On, the tab Verifiche of Adempimenti shows the photos of every open
   * verification (kept until the decision, also while a new photo is awaited), lets the operator approve by hand with the method, the document data and a note, add photos received on
   * WhatsApp or by e-mail, send or read out the access code, and keeps the register of the verifications with its export. Works alone: it needs none of the other identity flags.
   */
  identityOperatorWorkbench: false,
  /**
   * The AI review of the document of the check-in (backend `CheckInAiDocumentReview`), off by default. On, the guest is asked for an explicit consent before choosing the photo of the document, and
   * the photo is sent to an AI provider only with it, to fill the fields the server could not read. The fields it fills are marked for the guest to check.
   */
  checkInAiDocumentReview: false,
  /**
   * The scheduled messages of the routines (backend `ScheduledMessages`, E05/F07, NF-71, MSG-11, ADR-022), off until the product owner confirms the send window and the retry times and on in the
   * test environment only: it turns the routine action `MessageToGuest` into real sending. It decides what the host sees on the page of a booking: the section «Messaggi programmati» of the tab
   * Soggiorno (the timeline of what the routines will send, with «Modifica», «Salta» and «Invia ora») and the live update of the page when a message is held back. While it is off nothing is drawn,
   * nothing asks the server, and the backend answers 404 to the three endpoints of the messages and plans nothing. It works on the routines, so the backend needs `routines` on too: with the routines
   * closed nothing is planned or sent, whatever this flag says, and the section then tells that nothing is scheduled and has no link to the page of the routines.
   */
  scheduledMessages: false,
  /**
   * The agency's own domain as a whole site (backend `WhiteLabelHost`, E40, NF-140, NF-142, NF-143), off until the product owner turns it on in the test environment. Besides the booking site, the domain of an
   * agency then serves the guest check-in page and the owner portal with the agency's logo and colours, and the guest area accepts the last four digits of the phone as a second proof. Which of those a domain serves
   * is decided for each host by `resolve-host` (`surfaces`, `ownerLoginReady`), which says «on» only with this flag on, an allowed plan, a verified domain and the setting of the agency: the routes of a host read that
   * answer, never this flag. The screens that belong to no host read it: the choice of the proof in the form of «Le mie prenotazioni» (`/book/:orgSlug/my-bookings`, on the CasaZen domain and on a host). While it is
   * off nothing changes: a host serves the booking site and the pages it served before, the form asks for the code and the e-mail only, and the backend answers 404 to what it gates.
   */
  whiteLabelHost: false,
  /**
   * The registration of the agency domains with the sign-in service (backend `Auth0HostSync`, E40/F01/US02, NF-141), off until the product owner supplies credentials that may change the application (they are the owner's
   * to give). No screen of this client reads it: whether the owners of an agency can sign in on its domain is the `ownerLoginReady` of `resolve-host`, which the backend sets when the registration is done, by this
   * sync or by hand. The key exists so that every flag the server publishes is typed here, and for the pages of the backoffice that tell the agency where its domain stands.
   */
  auth0HostSync: false,
  siteEmbed: false,
  /**
   * The alerts of the deadlines of the month-end close in the bell of the administrators (backend `OwnerCloseDeadlineAlerts`), off until the product owner turns it on in the test environment:
   * the F24 of the withholding before the 16th and after it, the Certificazione Unica before 16 March, the owners of the month still open after the 10th. The page «Chiusura mensile» shows its
   * deadlines whatever this says; on, it also says that the bell will remind them.
   */
  ownerCloseDeadlineAlerts: false,
  /**
   * Ask CasaZen prepares what it explains (backend `AskActions`): after telling where a text lives (a section of the guest house guide, the chat
   * replies on the times, the house rules, the listing title and description) or what extras are, it offers to draft them, shows the draft and
   * saves it only when the host approves; extras are saved unpublished. Off until the product owner turns it on: while it is off Ask explains and
   * links the page, nothing asks `api/ask/guide-drafts`, `api/ask/property-drafts` or `api/ask/extras-drafts` (404 while off) and the button
   * «Prepara le istruzioni di arrivo» of a booking is not drawn.
   */
  askActions: false,
  /**
   * The supplements of the children and of the pets (backend `StaySupplements`), off until the product owner turns it on: on, the step «Prezzi»
   * of a property shows the age bands of the children (up to three, an amount per night per child or free) and the pet supplement (per stay or
   * per night), and the server adds them to the quote of the booking site and of the host. Off, the section is not drawn and no price changes.
   */
  staySupplements: false,
  /**
   * The settlement setup of the owners laid out as the agencies had it in their previous software (backend `OwnerSettlementRules`), off until the product
   * owner turns it on: the rules of each property (the property manager's percent, the revenue items per booking, the monthly percent charges, the commission
   * of each channel), the companies that issue the payment slips and the owner invoices with where their numbering starts, the company of each owner, the
   * VAT of a fixed monthly charge, the rounding of the withholding per stay and the payment slip of a payout. While it is off none of it is drawn, nothing asks
   * the server and the backend answers 404 to every one of those endpoints.
   */
  ownerMandateRepresentation: false,
  ownerSettlementRules: false,
  paymentRecovery: false,
  /**
   * The soft opt-in of the stay (backend `CheckInSoftOptIn`), off until the product owner turns it on: on, the check-in shows the guest who
   * booked the soft opt-in notice with an unticked box to object (when the context carries `softOptInNoticeVersion`) and an e-mail consent box
   * for the other guests, and an address given while buying or staying reaches the campaigns with no confirmation e-mail, so the CRM, the
   * groups and the guest page say so. Off, the check-in has the single consent box and every address waits for the double opt-in, as before.
   */
  checkInSoftOptIn: false,
  staffConsole: false,
  base31Checkout: false,
  aiTokenCredit: false,
  guestGuideMedia: false,
  octorateBillingSync: false,
  octorateTestScenarios: false,
  octorateWebhookHmac: false,
  octorateWebhookSubscriptions: false,
  publicExactPosition: false,
  sdiQuota31: false,
  sdiSendMetering: false,
  seoSignupCta: false,
  supplierRequestAutoCancel: false,
  ticinoNotificationAlerts: false,
  /**
   * The agency's access to a trusted supplier's portal on its behalf (backend `SupplierDelegatedAccess`), off until the product owner turns it on.
   * Off, the invite and the trusted-supplier settings hide the option and the delegated portal routes do not exist; the backend refuses the header anyway.
   */
  supplierDelegatedAccess: false,
  unifiedNavigation: false,
  plannerCompact: false,
  bookingWorkspace: false,
  stayJourney: false,
  checkinQueue: false,
  ownerBookingNet: false,
  propertyAccessFields: false,
  // The server grants the long-rent context to internal organizations only; the client also stops offering it at sign-up.
  longRentInternal: false,
  // Declared off: only the closed sections are drawn, there is no new way to collect money behind them yet.
  bookingDeposits: false,
  bookingDueDates: false,
  // Moving a stay to another unit on the same dates (backend `PlannerDragMove`): dragging its bar in the planner or «Sposta», always with a confirmation. Off, «Sposta» proposes new dates.
  plannerDragMove: false,
  // One row per expected guest in the Ospiti tab of the booking workspace (backend `BookingGuestSlots`): off, the tab shows the count only.
  bookingGuestSlots: false,
  /**
   * Messaggi on two columns (backend `InboxTwoColumns`): the list and the conversation side by side from the start, the views as pills with their
   * counts, channel, property and booking in the filter menu, the status of the WhatsApp numbers with «Configura», and the context of the booking
   * beside the conversation. Off, Messaggi is the page it always was. The counts are drawn only when the server sends them.
   */
  inboxTwoColumns: false,
  // The Cruscotto of the mockup (title, blocked arrival, queue tiles, KPI cards always open); the amounts to collect and the revenue per
  // currency come from the extended overview, and their cards stay hidden while the API does not send them.
  dashboardQueues: false,
  // The owner portal of the mockup (backend `OwnerPortalLayout`): user menu with language and «Profilo e contatti», agency line, bottom bar on the phone,
  // dashboard blocks, cards and panels. Off, the portal is the one it always was; the blocks that need data the API does not send yet are not drawn.
  ownerPortalLayout: false,
  /**
   * The supplier portal of the mockup (backend `SupplierPortalLayout`): «Oggi» and «Incassi e fatture» in the menu, the name and the plan in
   * the header, the settings with their own grouped menu (profile and calendars inside), the availability with the hour grid and the hours on
   * the side, and the actions on the rows of the home. Off, the portal is the one it always was. The tab Incassi still needs `supplierOnlinePayments`.
   */
  supplierPortalLayout: false,
  // Plan names and offers of price list 3.8 (backend `PlanCatalogV38`): the labels come from the API displayName and baseOffer, never from the client.
  planCatalogV38: false,
  // The ledger of Incassi split by currency with the totals of the whole period (backend `PaymentLedgerTotals`), since EUR and CHF never add up.
  paymentLedgerTotals: false,
  // Renewal dates, properties to complete and codes without Alloggiati credentials on the Amministrazione home (backend `OrgOverviewDetails`).
  orgOverviewDetails: false,
  // «Ultimo accesso» in the panel of a team member (backend `MemberLastAccess`).
  memberLastAccess: false,
  // Incassi records and shows a payment in a panel over the list (backend `PaymentDetailPanels`): `?task=record-payment` and `?detail=payment:<id>`.
  paymentDetailPanels: false,
  // The guest list with status pills and their counts, country, language, property and order, and the columns of stays, spend and consent
  // (backend `GuestListInsights`). Off, the list is the search of before; the fields the server does not send are not drawn.
  guestListInsights: false,
  // The booking site of a host, «Cerca casa», the embeddable widget and the supplier showcase on the CasaZen tokens (backend `PublicSiteTokens`).
  // The host's color stays on the site; the widget takes it only for its button. Off, the public pages keep their themes.
  publicSiteTokens: false,
  // Regional code, standard and minimum occupancy, late arrival with its supplement in the sheet, and Duplica, Archivia and the archived
  // properties (backend `PropertyGeneralDetails`). Off, the sheet and the list are the ones of before.
  propertyGeneralDetails: false,
  // «Richiedi un preventivo» on a Marketplace supplier: a request of kind Quote without a service (backend `MarketplaceQuoteRequest`).
  marketplaceQuoteRequest: false,
  // The vote of the host on a finished job, and the mean of the votes on the Marketplace cards (backend `SupplierRatings`).
  supplierRatings: false,
  // «Chi paga» and «Cambia» on the panel of an intervention, and the payer chosen with a new request (backend `InterventionPayer`).
  interventionPayer: false,
  // The list «Da incassare» of Incassi: one table per currency with its total, who pays, due date and state (backend `PaymentReceivables`).
  paymentReceivables: false,
  // The Cruscotto as one list, «Da fare oggi», with the work of every page, and the icons of the work on the Planner's bars
  // (backend `DashboardPlanner`). Off, the Cruscotto and the Planner are the ones of before.
  dashboardPlanner: false,
  // With `dashboardPlanner`, the Cruscotto is one page of cards in the order of the person, and what comes back every day can be given to the AI or
  // to CasaZen from a card, from «Automatizza» and from «Chiedi a CasaZen» (backend `DashboardTodayCards`). Off, the list of before.
  dashboardTodayCards: false,
  // With `dashboardTodayCards`, «Crea la tua routine» is a conversation: it proposes the whole routine, asks what is missing and says what cannot be done
  // (backend `RoutineProposals`). Off, the sentence of the host fills the lists as before.
  routineProposals: false,
  // A routine may apply the change of a stay a guest accepted in the portal, within the limits of the host (backend `RoutineStayChanges`).
  routineStayChanges: false,
  // A routine may start from what suppliers and guests do around a stay: a refused job, a quote, a late cleaning, an extra (backend `RoutineCases`).
  routineCases: false,
  reportsSuite: false,
  // «Assegna» on a cleaning to assign in «Da fare oggi» opens the choice of the cleaner on the spot (backend `DashboardCleaningAssign`).
  // Off, it opens the Interventions page as before.
  dashboardCleaningAssign: false,
  // What CasaZen can do alone is no longer asked: receipts looked for on Alloggiati Web, months entrusted to the channel manager, cleaning by the
  // usual supplier, short iCal failures (backend `HostTaskAutomation`). Off, each one is a task as before.
  hostTaskAutomation: false,
  // One statement per owner and month across its properties, the calendar of the transfers and the balance per property (backend `OwnerMonthlyStatement`).
  ownerMonthlyStatement: false,
  // The values and the prices a new property starts from and «Configura in blocco» in Impostazioni (backend `PropertyStartingValues`).
  // Off, «Valori predefiniti» keeps the late arrival only.
  propertyStartingValues: false,
  // The labels of the bookings: Impostazioni, the sheet of a booking and the filter of the list (backend `BookingLabels`).
  bookingLabels: false,
  // «Strategia dei ricavi» in Impostazioni: the goals and the limits the agents keep to (backend `RevenueStrategy`).
  revenueStrategy: false,
  // What the owners see in their portal, chosen by the agency (backend `OwnerPortalVisibility`). Off, they see everything as before.
  ownerPortalVisibility: false,
  // The state per property, the police register, the ready reports sent together and the ROSS1000 month day by day (backend `ComplianceWorkbench`).
  // Off, the pages of the section stay as before.
  complianceWorkbench: false,
  // The check-out on one page, with the cleaning of the usual supplier at its time and price (backend `CheckoutOnePage`). Off, the five steps.
  checkoutOnePage: false,
  // «Agenti AI» in place of «Routine AI»: flows made of routines, scripts, webhooks and agents, with their runs and rules (backend `AgentEngine`).
  // Off, the routines stay as before and none of the flags below counts.
  agentEngine: false,
  // «Affida un lavoro», the flow asked for in words (backend `AgentBuilder`).
  agentBuilder: false,
  // Steps written as a script, without AI credit (backend `AgentScripts`).
  agentScripts: false,
  // Steps that send data to another program, and flows another program starts (backend `AgentWebhooks`).
  agentWebhooks: false,
  // Flows adapted when CasaZen changes, with the notice of what is different (backend `AgentFlowUpdates`).
  agentFlowUpdates: false,
  // The tab «Memoria» (backend `AgentMemory`).
  agentMemory: false,
  // New versions proposed from the cases that went wrong (backend `AgentImprovement`).
  agentImprovement: false,
  // The Builder starts from known solutions and from what the organization accepted (backend `AgentBuilderSkill`).
  agentBuilderSkill: false,
  // The steps that always do the same pass to the code (backend `AgentDistillation`).
  agentDistillation: false,
  // The tab «Suggerimenti»: work done by hand over and over (backend `AutomationSuggestions`).
  automationSuggestions: false,
  // External access to the tools of the agents (backend `AgentMcp`).
  agentMcp: false,
  // Steps that work on an external site with a browser (backend `AgentBrowser`).
  agentBrowser: false,
  // The person's own access handed to CasaZen for those sites (backend `AgentSpidAccess`).
  agentSpidAccess: false,
  // Page «Salute degli agenti» of the staff (backend `AgentObservability`). It does not depend on the engine: what went wrong has to stay readable after it is switched off.
  agentObservability: false,
};

/** Without the engine, or for a workspace that may not use it, none of the flags of the agents counts. */
export function withoutAgents(flags: FeatureFlags): FeatureFlags {
  return { ...flags, agentEngine: false, ...Object.fromEntries(DEPENDENT_AGENT_FLAGS.map((key) => [key, false])) };
}

export function parseFeatureFlags(data: unknown): FeatureFlags {
  const source = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  const flags = { ...DEFAULT_FEATURE_FLAGS };
  for (const key of Object.keys(DEFAULT_FEATURE_FLAGS) as FeatureFlagKey[]) {
    flags[key] = source[key] === true;
  }
  return flags.agentEngine ? flags : withoutAgents(flags);
}

export function isFeatureEnabled(flags: Partial<FeatureFlags> | undefined, key: FeatureFlagKey): boolean {
  return flags?.[key] === true;
}

export type FeatureFlagRule = FeatureFlagKey | readonly FeatureFlagKey[] | { readonly all: readonly FeatureFlagRule[] };

/** No rule is no limit; otherwise the rule is met when its flag, or any flag of its list, is on; `all` asks every rule of it. */
export function isFeatureRuleEnabled(flags: Partial<FeatureFlags> | undefined, rule: FeatureFlagRule | undefined): boolean {
  if (rule === undefined) return true;
  if (typeof rule === 'string') return isFeatureEnabled(flags, rule);
  if ('all' in rule) return rule.all.every((part) => isFeatureRuleEnabled(flags, part));
  return rule.some((key) => isFeatureEnabled(flags, key));
}
