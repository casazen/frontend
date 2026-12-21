import { searchWithDetail } from '@/lib/detail-address';

export const CRM_PROFILE_DRAWER_KIND = 'crm-guest';
export const CRM_GUESTS_PATH = '/app/short-rent/crm/guests';

export const crmProfilePanelHref = (id: string) => `${CRM_GUESTS_PATH}${searchWithDetail('', { kind: CRM_PROFILE_DRAWER_KIND, id })}`;

/** The page of the profile, which with the panel over the list is opened only on purpose: without `view=page` its address opens the panel. */
export const crmProfileFullPageHref = (id: string) => `${CRM_GUESTS_PATH}/${encodeURIComponent(id)}?view=page`;
