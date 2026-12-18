import { useMemo, useState, type ReactNode } from 'react';
import { SheetDirtyContext } from './sheet-dirty-context';

/** What the open section changed and did not save yet: the save bar says it, and leaving the sheet asks first. */
export function SheetDirtyProvider({ children }: { children: ReactNode }) {
  const [changes, setChanges] = useState<string[]>([]);
  const value = useMemo(() => ({ changes, setChanges, clear: () => setChanges([]) }), [changes]);
  return <SheetDirtyContext.Provider value={value}>{children}</SheetDirtyContext.Provider>;
}
