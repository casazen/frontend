import { createContext } from 'react';

export interface SettingsPageHeading {
  /** Beside the title of the frame: where the page that is shown puts its own state and buttons. */
  aside: HTMLElement | null;
}

/** Set inside the frame of Impostazioni, which draws the title of the page: `PageHeader` then adds only what the page brings. */
export const SettingsPageHeadingContext = createContext<SettingsPageHeading | null>(null);
