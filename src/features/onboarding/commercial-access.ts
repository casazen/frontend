import { ONBOARDING_FLOW_KEYS, type OnboardingFlowKey } from '@/types/onboarding.types';
import type { UserDetail } from '@/types';

type CommercialProfile = Pick<UserDetail, 'workspaceSubscriptionActive' | 'commercialEnabledAddons'>;
type Profile = CommercialProfile | null | undefined;

const HOST_PATH = /^\/app\/(short-rent|long-rent|account)(?:\/|$)/;
const ACCOUNT_ACCESS = /^\/app\/(?:account\/(?:billing|profile)|(?:short|long)-rent\/(?:settings\/(?:plan|billing)|profile))(?:\/|$)/;

const PART_MODULES: Readonly<Record<string, string>> = {
  octorateconnection: 'channels', channels: 'channels', listings: 'channels',
  prices: 'pricing', pricesrules: 'pricing', compliance: 'compliance', guestregistration: 'compliance',
  identification: 'identification', messagesai: 'ai', partners: 'operations',
};

export function hasCommercialModule(profile: Profile, module: string): boolean {
  return profile?.workspaceSubscriptionActive === true && profile.commercialEnabledAddons?.includes(module) === true;
}

/** Paths of mixed workspaces (marketplace, inbox, property sheet) stay open. Their individual operations check their module. */
export function commercialModuleForPath(path: string): string | null {
  if (!HOST_PATH.test(path)) return null;
  const part = path.match(/\/onboarding\/parts\/([^/]+)/)?.[1];
  if (part) return PART_MODULES[part] ?? null;

  if (/\/(?:integrations\/(?:channel-manager|octorate)|settings\/integration|(?<!reports\/)channels|ota|marketplace\/(?:activate|request)|onboarding\/panel\/channel-access)(?:\/|$)/.test(path)) return 'channels';
  if (/\/(?:settings\/(?:domain|embed|site-appearance|site-documents|payments)|vetrina|reviews)(?:\/|$)/.test(path)) return 'direct-booking';
  if (/\/(?:compliance\/identification|verifications|properties\/[^/]+\/qr|bookings\/[^/]+\/check-in)(?:\/|$)/.test(path)) return 'identification';
  if (/\/(?:compliance|alloggiati|reports\/tourist-tax|onboarding\/(?:bulk|panel\/(?:police|istat)))(?:\/|$)/.test(path)) return 'compliance';
  if (/\/automations(?:\/|$)/.test(path)) return 'ai';
  if (/\/settings\/(?:assistant|ai|agents|connected-assistant)(?:\/|$)/.test(path)) return 'ai';
  if (/\/(?:interventions|service-requests|trusted-suppliers|marketplace\/(?:suppliers|partners)|leases\/[^/]+\/manutenzione)(?:\/|$)/.test(path)) return 'operations';
  if (/^\/app\/short-rent\/fiscal\/(?:setup|issuer|documents)(?:\/|$|[?#])/.test(path)) return null;
  if (/\/(?:fiscal|accountant|owner-invoices|owners\/[^/]+\/financial|self-billing|withholding)(?:\/|$)/.test(path)) return 'fiscal';
  if (/\/properties\/[^/]+\/pricing(?:\/|$)/.test(path)) return 'pricing';
  // «Il mese» and Panoramica are for every host: only the other views of the revenue belong to the revenue module.
  if (/\/(?:payments\/revenue|reports\/(?:revenue|occupancy|channels|margins|owners|downloads|collections|channel-costs))(?:\/|$)/.test(path)) return 'revenue';
  if (/^\/app\/short-rent\/crm\/social(?:\/meta-callback)?\/?$/.test(path)) return 'social';
  if (/\/(?:crm|settings\/marketing)(?:\/|$)/.test(path)) return 'crm';
  return null;
}

export function commercialRouteAllowed(profile: Profile, destination: string): boolean {
  let path: string;
  try {
    path = decodeURI(destination.split(/[?#]/, 1)[0]).toLowerCase();
  } catch {
    return false;
  }
  if (!HOST_PATH.test(path) || ACCOUNT_ACCESS.test(path)) return true;
  if (/\/approval-queue(?:\/|$)/.test(path)) return hasCommercialModule(profile, 'ai') || hasCommercialModule(profile, 'crm');
  const module = commercialModuleForPath(path);
  if (module === 'social') return hasCommercialModule(profile, 'social') || hasCommercialModule(profile, 'crm');
  return module ? hasCommercialModule(profile, module) : profile?.workspaceSubscriptionActive === true;
}

export function commercialPartAllowed(profile: Profile, part: string): boolean {
  const module = PART_MODULES[part.toLowerCase()];
  return module ? hasCommercialModule(profile, module) : profile?.workspaceSubscriptionActive === true;
}

const FLOW_MODULES: Record<OnboardingFlowKey, string> = {
  Listings: 'channels', Bookings: 'channels', Messages: 'channels',
  CheckInCompliance: 'compliance', Documents: 'fiscal', Reports: 'revenue',
};

export function availableWorkspaceFlows(profile: Profile): OnboardingFlowKey[] {
  return ONBOARDING_FLOW_KEYS.filter(flow => hasCommercialModule(profile, FLOW_MODULES[flow]));
}
