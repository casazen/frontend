import { createContext } from 'react';

export type AskRequest =
  | { intent: 'search'; question?: string }
  | { intent: 'arrivals.incompleteToday' }
  | { intent: 'topic'; topic: string; propertyId?: string; draft?: boolean };

export interface AskContextValue {
  canReadArrivals: boolean;
  /** Ask may prepare a section of the house guide and save it once the host approves it (`askActions`). */
  canDraft: boolean;
  open: (request: AskRequest, from: HTMLElement) => void;
}

export const AskContext = createContext<AskContextValue | null>(null);
