import { create } from 'zustand';
import type { AutomationKind } from './automation-model';

export interface AutomationRequest {
  /** Without a kind the list of what can be automated opens. */
  kind?: AutomationKind;
  /** What the person wrote, for a routine of their own. */
  text?: string;
  propertyId?: string;
}

interface AutomationState {
  request: AutomationRequest | null;
  open: (request?: AutomationRequest) => void;
  close: () => void;
}

export const useAutomationStore = create<AutomationState>()((set) => ({
  request: null,
  open: (request = {}) => set({ request }),
  close: () => set({ request: null }),
}));
