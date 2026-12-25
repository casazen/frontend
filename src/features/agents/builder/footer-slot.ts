import { createContext } from 'react';

/** Where the buttons of a stage go: the frame around it (the side panel, or «Chiedi a CasaZen») stays put while the stages change. */
export const FooterSlot = createContext<HTMLElement | null>(null);
