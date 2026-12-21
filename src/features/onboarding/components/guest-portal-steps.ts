export const GUEST_PORTAL_STEPS = ['brand', 'guide', 'extras', 'suppliers', 'chat', 'reviews', 'ota'] as const;

export type GuestPortalStep = (typeof GUEST_PORTAL_STEPS)[number];

/** The guest portal in the settings: the house guide is edited in the settings of the property (`houseGuidePath`). */
export const PORTAL_SETTINGS_STEPS: readonly GuestPortalStep[] = GUEST_PORTAL_STEPS.filter((step) => step !== 'guide');

export const HOUSE_GUIDE_STEPS: readonly GuestPortalStep[] = ['guide'];
