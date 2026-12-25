import { useAgentsStore } from '../agents-store';
import { useAgentScreens } from '../agents-screens';

/** Opens the panel of a connected site; `null` while the sites are off. */
export function useOpenPortal(): ((connectionId: string) => void) | null {
  const { portal } = useAgentScreens();
  const open = useAgentsStore((store) => store.open);
  return portal ? (connectionId) => open({ kind: 'portal', connectionId }) : null;
}
