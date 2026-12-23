import { create } from 'zustand';

interface InterventionRows {
  /** The interventions as the list behind the drawer shows them; empty when the drawer was opened from another page. */
  ids: readonly string[];
  offset: number;
  total: number;
  show: (rows: { ids: readonly string[]; offset: number; total: number } | null) => void;
}

const NONE = { ids: [], offset: 0, total: 0 } as const;

export const useInterventionRows = create<InterventionRows>((set) => ({
  ...NONE,
  show: (rows) => set(rows ?? NONE),
}));
