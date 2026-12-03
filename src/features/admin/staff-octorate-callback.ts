import { isOctorateCallbackPath } from '@/features/integrations/octorate/octorate-callback';

const STAFF_PREPARATION_PATH = '/app/admin/property-preparation';
const PENDING_ORGANIZATION = 'casazen:staff-octorate-consent-org';
const staffState = /^staff\.([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})\.[a-z\d_-]+$/i;

type StaffConsentCallback =
  | { kind: 'granted'; orgId: string; code: string; state: string }
  | { kind: 'refused'; orgId?: string }
  | { kind: 'invalid'; orgId?: string };

let pendingCallback: StaffConsentCallback | undefined;

/** Only the selected agency is remembered in this tab so a provider denial without a state can return to staff. */
export function rememberStaffConsentAgency(orgId: string) {
  try { sessionStorage.setItem(PENDING_ORGANIZATION, orgId); } catch { /* A callback with state works without session storage. */ }
}

export function forgetStaffConsentAgency() {
  try { sessionStorage.removeItem(PENDING_ORGANIZATION); } catch { /* Storage is optional. */ }
}

/** Before Auth0 and the workspace router start, take the shared callback into the protected admin route.
 * The code and state stay in memory until the admin screen consumes them. The server validates their binding. */
export function captureStaffOctorateCallback() {
  if (!isOctorateCallbackPath(window.location.pathname)) return;
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state') ?? '';
  let rememberedOrg: string | null = null;
  try { rememberedOrg = sessionStorage.getItem(PENDING_ORGANIZATION); } catch { /* Storage is optional. */ }
  if (!state.startsWith('staff.') && !(rememberedOrg && !state && (params.has('error') || params.has('code')))) return;

  const orgId = staffState.exec(state)?.slice(1).join('-').toLowerCase();
  const code = params.get('code')?.trim();
  if (params.has('error')) {
    pendingCallback = { kind: 'refused', orgId: orgId ?? rememberedOrg ?? undefined };
  } else if (orgId && code && (!rememberedOrg || orgId === rememberedOrg.toLowerCase())) {
    pendingCallback = { kind: 'granted', orgId, code, state };
  } else {
    pendingCallback = { kind: 'invalid', orgId };
  }
  forgetStaffConsentAgency();
  window.history.replaceState(null, '', STAFF_PREPARATION_PATH);
}

export function hasStaffOctorateCallback() {
  return pendingCallback !== undefined;
}

export function takeStaffOctorateCallback() {
  const callback = pendingCallback;
  pendingCallback = undefined;
  return callback;
}
