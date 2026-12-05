import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { AddonUsageSection } from '../addon-usage-section';
import type { AddonUsage } from '@/types';

const state = vi.hoisted(() => ({ data: null as AddonUsage | null, buy: vi.fn() }));
vi.mock('@/queries/use-billing', () => ({
  useAddonUsage: () => ({ data: state.data, isError: false }),
  useBuyAiCreditTopUp: () => ({ mutate: state.buy, isPending: false }),
}));

describe('AddonUsageSection', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    state.buy.mockReset();
  });

  it('stays hidden when no usage-based add-on applies', () => {
    state.data = { ai: null, sdi: null };
    const { container } = render(<AddonUsageSection />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the AI credit left, says it does not carry over, and buys a top-up', () => {
    state.data = {
      ai: { period: '2027-01-01', includedTokens: 2_000_000, topUpTokens: 1_000_000, usedTokens: 3_000_000, remainingTokens: 0, topUpSize: 1_000_000, topUpAvailable: true },
      sdi: null,
    };
    render(<AddonUsageSection />);
    expect(screen.getByText(i18n.t('addonUsage.ai.exhausted'))).toBeVisible();
    expect(screen.getByText(i18n.t('addonUsage.ai.renewal'))).toBeVisible();
    expect(screen.getByRole('meter', { name: i18n.t('addonUsage.ai.title') })).toHaveAttribute('aria-valuenow', '3000000');
    fireEvent.click(screen.getByTestId('ai-credit-top-up'));
    expect(state.buy).toHaveBeenCalledOnce();
  });

  it('counts the SDI sends beyond the included ones', () => {
    state.data = { ai: null, sdi: { period: '2027-01-01', sent: 1_012, included: 1_000, excess: 12 } };
    render(<AddonUsageSection />);
    expect(screen.getByText(i18n.t('addonUsage.sdi.excess', { excess: '12' }))).toBeVisible();
  });
});
