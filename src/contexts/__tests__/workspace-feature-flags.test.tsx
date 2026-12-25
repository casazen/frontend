import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FeatureFlagsContext } from '../feature-flags-context';
import { WorkspaceFeatureFlags } from '../workspace-feature-flags';

const flags = {
  ...DEFAULT_FEATURE_FLAGS, askActions: true, messageAssistant: true, routines: true, aiTokenCredit: true, agentEngine: true, agentMemory: true,
  sdiSubmission: true, sdiChannelChoice: true, sdiQuota31: true, fiscalDocumentIssuance: true,
};

describe('Listino 3.6', () => {
  it.each([
    [true, [], false, false],
    [true, ['ai'], true, false],
    [true, ['sdi'], false, true],
    [true, ['ai', 'sdi'], true, true],
    [false, ['ai', 'sdi'], false, false],
  ] as const)('subscription %s, modules %j', (active, modules, ai, sdi) => {
    const client = new QueryClient();
    client.setQueryData(['me'], { workspaceSubscriptionActive: active, commercialEnabledAddons: modules });
    const { result } = renderHook(useFeatureFlags, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
            <WorkspaceFeatureFlags area="short-rent">{children}</WorkspaceFeatureFlags>
          </FeatureFlagsContext.Provider>
        </QueryClientProvider>
      ),
    });
    expect(result.current).toMatchObject({
      aiAccess: ai, sdiAccess: sdi,
      flags: {
        askActions: ai, messageAssistant: ai, routines: ai, aiTokenCredit: ai, agentEngine: ai, agentMemory: ai,
        sdiSubmission: sdi, sdiChannelChoice: sdi, sdiQuota31: sdi, fiscalDocumentIssuance: active,
      },
    });
  });
});
