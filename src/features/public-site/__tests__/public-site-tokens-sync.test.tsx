import { afterEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { PUBLIC_SITE_TOKENS_ATTRIBUTE } from '@/features/public-site/public-site-tokens';
import { PublicSiteTokensSync } from '@/features/public-site/public-site-tokens-sync';

function renderSync(publicSiteTokens: boolean) {
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, publicSiteTokens }, isLoading: false }}>
      <PublicSiteTokensSync />
    </FeatureFlagsContext.Provider>,
  );
}

describe('PublicSiteTokensSync', () => {
  afterEach(() => document.documentElement.removeAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE));

  it('PublicSiteTokensSync_FlagOff_LeavesTheDocumentAlone', () => {
    renderSync(false);

    expect(document.documentElement).not.toHaveAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE);
  });

  it('PublicSiteTokensSync_FlagOn_MarksTheDocumentUntilItLeaves', () => {
    const { unmount } = renderSync(true);

    expect(document.documentElement).toHaveAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE, 'casazen');
    unmount();
    expect(document.documentElement).not.toHaveAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE);
  });
});
