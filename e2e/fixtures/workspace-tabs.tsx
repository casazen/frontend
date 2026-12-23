import '@/i18n/config';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WorkspaceChoice } from '@/components/auth/workspace-choice';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { createSignalrFactory } from '@/features/notifications/realtime-client';
import api, { setApiAuthHandlers } from '@/lib/axios';
import { selectWorkspace } from '@/lib/demo-workspace';

const getAccessToken = async () => 'same-test-token';
setApiAuthHandlers({ getAccessToken });

async function probe() {
  await api.get('/users/me');
  const hub = await createSignalrFactory(getAccessToken)();
  // Playwright ends negotiation before a socket is opened.
  await hub.start().catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, demoWorkspaces: true }, isLoading: false }}>
      <WorkspaceChoice>
        <button onClick={() => void probe()}>Probe</button>
        <button onClick={() => { selectWorkspace(); location.reload(); }}>Reset</button>
      </WorkspaceChoice>
    </FeatureFlagsContext.Provider>
  </QueryClientProvider>,
);
