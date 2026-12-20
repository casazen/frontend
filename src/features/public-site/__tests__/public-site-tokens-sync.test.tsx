import { afterEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import {
  PUBLIC_SITE_SCHEME_ATTRIBUTE,
  PUBLIC_SITE_TOKENS_ATTRIBUTE,
  usePublishPublicColorScheme,
} from '@/features/public-site/public-site-tokens';
import { PublicSiteTokensSync } from '@/features/public-site/public-site-tokens-sync';
import type { PublicColorScheme } from '@/types';

function OrgSite({ scheme }: { scheme: PublicColorScheme | null }) {
  usePublishPublicColorScheme(scheme);
  return null;
}

function renderSync(publicSiteTokens: boolean, scheme?: PublicColorScheme | null) {
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, publicSiteTokens }, isLoading: false }}>
      <PublicSiteTokensSync />
      {scheme === undefined ? null : <OrgSite scheme={scheme} />}
    </FeatureFlagsContext.Provider>,
  );
}

describe('PublicSiteTokensSync', () => {
  afterEach(() => {
    document.documentElement.removeAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE);
    document.documentElement.removeAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE);
  });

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

  it('PublicSiteTokensSync_FlagOffAndDarkOrg_LeavesTheSchemeAlone', () => {
    renderSync(false, 'dark');

    expect(document.documentElement).not.toHaveAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE);
  });

  it('PublicSiteTokensSync_FlagOnAndDarkOrg_MarksTheDarkSchemeUntilTheSiteLeaves', () => {
    const { rerender } = renderSync(true, 'dark');

    expect(document.documentElement).toHaveAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE, 'dark');
    rerender(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, publicSiteTokens: true }, isLoading: false }}>
        <PublicSiteTokensSync />
      </FeatureFlagsContext.Provider>,
    );
    expect(document.documentElement).not.toHaveAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE);
    expect(document.documentElement).toHaveAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE, 'casazen');
  });

  it.each([['light' as const], [null]])('PublicSiteTokensSync_FlagOnAndScheme_%s_StaysLight', (scheme) => {
    renderSync(true, scheme);

    expect(document.documentElement).not.toHaveAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE);
  });
});
