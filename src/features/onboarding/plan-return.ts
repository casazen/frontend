import { useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { readMarketplaceReturnTo } from '@/features/marketplace/lib/return-to';
import { commercialPartAllowed } from './commercial-access';
import { planResumeHref } from './plan-resume';

const PARAM = 'planPart';
const INVENTORY_PARTS = ['octorateConnection', 'properties', 'channels', 'listings'] as const;
type InventoryPart = (typeof INVENTORY_PARTS)[number];

function isInventoryPart(value: unknown): value is InventoryPart {
  return INVENTORY_PARTS.some(part => part === value);
}

export function inventoryPlanPart(params: URLSearchParams): InventoryPart | null {
  const value = params.get(PARAM);
  return isInventoryPart(value) ? value : null;
}

export function withPlanPart(to: string, part: unknown): string {
  if (!isInventoryPart(part)) return to;
  const [pathname, search] = to.split('?');
  if (!/^\/app\/short-rent\/(?:integrations\/channel-manager|channels|properties\/create|properties\/[^/]+\/edit)$/.test(pathname)) return to;
  const params = new URLSearchParams(search);
  params.set(PARAM, part);
  return `${pathname}?${params}`;
}

export function usePlanReturn() {
  const [params] = useSearchParams();
  const part = inventoryPlanPart(params);
  const { flags } = useFeatureFlags();
  const workspace = useContext(WorkspaceContext);
  const profile = useCommercialProfile();
  return part && flags.octorateOnboarding && workspace?.hasPermission('short-rent', 'property.read') && commercialPartAllowed(profile, part)
    ? planResumeHref(part) : null;
}

export function connectReturnScope(userId: string | undefined, orgId: string | undefined): string | null {
  return userId && orgId ? `casazen:octorate-plan-return:${encodeURIComponent(userId)}:${encodeURIComponent(orgId)}` : null;
}

interface ConnectReturn {
  part: InventoryPart | null;
  propertyId: string | null;
  returnTo: string | null;
}

function propertyIdOrNull(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z0-9-]{1,100}$/i.test(value) ? value : null;
}

export function rememberConnectReturn(scope: string | null, part: InventoryPart | null, params?: URLSearchParams): void {
  if (!scope) return;
  try {
    const propertyId = propertyIdOrNull(params?.get('propertyId'));
    const returnTo = params ? readMarketplaceReturnTo(params.toString()) : null;
    if (part || propertyId || returnTo) sessionStorage.setItem(scope, JSON.stringify({ part, propertyId, returnTo, expiresAt: Date.now() + 60 * 60 * 1000 }));
    else sessionStorage.removeItem(scope);
  } catch { /* Storage-disabled browsers still return to the connection wizard. */ }
}

export function takeConnectReturn(scope: string | null): ConnectReturn | null {
  if (!scope) return null;
  try {
    const raw = sessionStorage.getItem(scope);
    sessionStorage.removeItem(scope);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!Number.isFinite(saved?.expiresAt) || saved.expiresAt <= Date.now()) return null;
    const returnParams = new URLSearchParams();
    if (typeof saved.returnTo === 'string') returnParams.set('returnTo', saved.returnTo);
    return {
      part: isInventoryPart(saved.part) ? saved.part : null,
      propertyId: propertyIdOrNull(saved.propertyId),
      returnTo: readMarketplaceReturnTo(returnParams.toString()),
    };
  } catch { return null; }
}
