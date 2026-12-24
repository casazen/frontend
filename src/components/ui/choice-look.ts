import { createContext } from 'react';

export type ChoiceLook = 'tile' | 'row' | 'list';

/** How the choices of a flow are drawn: a tile with its tick in the corner, a row that starts with its radio, or such rows one under the other. */
export const ChoiceLookContext = createContext<ChoiceLook>('tile');
