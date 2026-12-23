import { createContext } from 'react';

export type ChoiceLook = 'tile' | 'row';

/** How the choices of a flow are drawn: a tile with its tick in the corner, or a row that starts with its radio. */
export const ChoiceLookContext = createContext<ChoiceLook>('tile');
