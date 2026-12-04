import { createContext } from 'react';
import type { DraftGates } from './draft-kinds';

export type AskRequest =
  | { intent: 'search'; question?: string }
  | { intent: 'arrivals.incompleteToday' }
  | { intent: 'topic'; topic: string; propertyId?: string; draft?: boolean };

export interface AskContextValue {
  canReadArrivals: boolean;
  /** What Ask may prepare and save once the host approves it (`askActions`): guest portal texts, property texts. */
  drafts: DraftGates;
  open: (request: AskRequest, from: HTMLElement) => void;
}

export const AskContext = createContext<AskContextValue | null>(null);
