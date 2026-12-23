import { create } from 'zustand';
import type { AutomationKind } from './automation-model';

export interface AutomationRequest {
  /** Without a kind the list of what can be automated opens. */
  kind?: AutomationKind;
  /** What the person wrote, for a routine of their own. */
  text?: string;
  propertyId?: string;
  /** The work of the card it was opened from: the booking, or the version of the document of the owner. */
  subjectId?: string;
  /** Who or what that work is about, for «Comincia da …». */
  subject?: string;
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
