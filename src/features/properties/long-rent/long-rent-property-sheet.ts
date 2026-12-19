export type LongRentPropertyPanel = 'contracts' | 'expenses' | 'maintenance' | 'documents' | 'requests' | 'data';

/** The six tabs of board 132, in its order; the sheet opens on the contracts when the person may read them, else on the expenses. */
export function longRentPropertyPanels(canReadLeases: boolean): LongRentPropertyPanel[] {
  return canReadLeases
    ? ['data', 'contracts', 'documents', 'expenses', 'maintenance', 'requests']
    : ['data', 'documents', 'expenses', 'requests'];
}

export function longRentPropertyPanelOf(value: string | null, panels: readonly LongRentPropertyPanel[]): LongRentPropertyPanel {
  return panels.find((panel) => panel === value) ?? (['contracts', 'expenses'] as const).find((panel) => panels.includes(panel)) ?? panels[0];
}
