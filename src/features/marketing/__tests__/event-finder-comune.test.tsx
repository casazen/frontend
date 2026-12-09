import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { EventFinder } from '../event-finder';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('@/components/shared/comune-picker', () => ({
  ComunePicker: ({ onChange, 'data-testid': testId }: { onChange: (comune: { istatCode: string; name: string } | null) => void; 'data-testid'?: string }) => (
    <button type="button" data-testid={testId} onClick={() => onChange({ istatCode: '046017', name: 'Lucca' })}>
      Lucca
    </button>
  ),
}));

const ON = { ...DEFAULT_FEATURE_FLAGS, marketingAllHomes: true };

function view(node: ReactNode, flags = ON) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.post).mockResolvedValue([]);
});

describe('event finder by comune', () => {
  it('searches the events of a comune of the official list instead of the home', async () => {
    view(<EventFinder propertyId="house" selected={null} manual={null} onSelect={vi.fn()} onManual={vi.fn()} />);

    expect(screen.getByTestId('event-mode-home')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByTestId('event-mode-comune'));
    expect(screen.getByTestId('event-search')).toBeDisabled();
    expect(screen.getByTestId('event-needs-property')).toHaveTextContent('Scegli un comune');

    fireEvent.click(screen.getByTestId('event-comune'));
    fireEvent.click(screen.getByTestId('event-search'));

    const from = todayInRome();
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/events', { istatCode: '046017', from, to: addDays(from, 60) }, expect.anything()),
    );
  });

  it('for all the homes, asks only for a comune', () => {
    view(<EventFinder propertyId="all" selected={null} manual={null} onSelect={vi.fn()} onManual={vi.fn()} />);

    expect(screen.queryByTestId('event-mode')).toBeNull();
    expect(screen.getByTestId('event-comune')).toBeVisible();
  });

  it('keeps the search near the home while the flag is off', () => {
    view(<EventFinder propertyId="house" selected={null} manual={null} onSelect={vi.fn()} onManual={vi.fn()} />, DEFAULT_FEATURE_FLAGS);

    expect(screen.queryByTestId('event-mode')).toBeNull();
    expect(screen.queryByTestId('event-comune')).toBeNull();
    expect(screen.getByTestId('event-search')).toBeEnabled();
  });
});
