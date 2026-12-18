import { createContext, useContext } from 'react';

export interface SheetDirty {
  changes: string[];
  setChanges: (changes: string[]) => void;
  clear: () => void;
}

export const SheetDirtyContext = createContext<SheetDirty>({ changes: [], setChanges: () => undefined, clear: () => undefined });

export function useSheetDirty() {
  return useContext(SheetDirtyContext);
}
