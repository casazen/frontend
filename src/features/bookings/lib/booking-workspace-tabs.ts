export const WORKSPACE_TABS = ['details', 'guests', 'payment', 'messages', 'notes', 'history'] as const;
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

/**
 * The `?tab=` of today keeps opening the right place: `guest` (Check-in online) is the Ospiti tab, `alloggiati` the obligations in
 * Note e documenti, `portal` the extras of the guest in Dettagli. An unknown value opens Dettagli.
 */
export function workspaceTabOf(value: string | null): WorkspaceTab {
  if (value === 'guest') return 'guests';
  if (value === 'alloggiati') return 'notes';
  return (WORKSPACE_TABS as readonly string[]).includes(value ?? '') ? (value as WorkspaceTab) : 'details';
}
