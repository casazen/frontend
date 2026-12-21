export const WORKSPACE_TABS = ['details', 'guests', 'payment', 'messages', 'portal', 'notes', 'history'] as const;
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

/**
 * The `?tab=` of today keeps opening the right place: `guest` (Check-in online) and `alloggiati` are the Ospiti tab, `history`
 * was a part of the stay and is now its own tab. An unknown value opens Dettagli.
 */
export function workspaceTabOf(value: string | null): WorkspaceTab {
  if (value === 'guest' || value === 'alloggiati') return 'guests';
  return (WORKSPACE_TABS as readonly string[]).includes(value ?? '') ? (value as WorkspaceTab) : 'details';
}
