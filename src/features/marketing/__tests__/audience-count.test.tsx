import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { ConditionCount, SegmentCount } from '../audience-count';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const everyone = { version: '1.0', groups: [] };

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('audience count', () => {
  it('says how many guests the rules select when fewer can receive the e-mail', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ count: 0, matching: 12 });
    view(<SegmentCount segmentId="group-1" />);

    expect(await screen.findByText('0 ospiti raggiungibili su 12')).toBeInTheDocument();
    expect(screen.getByTestId('audience-reach')).toHaveTextContent('manca il consenso o un indirizzo confermato');
  });

  it('keeps the short count when every guest of the group can be reached', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ count: 3, matching: 3 });
    view(<ConditionCount condition={everyone} />);

    expect(await screen.findByText('3 ospiti')).toBeInTheDocument();
    expect(screen.queryByTestId('audience-reach')).toBeNull();
  });

  it('reads an answer without the matching count as before', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ count: 1 });
    view(<SegmentCount segmentId="group-1" />);

    expect(await screen.findByText('1 ospite')).toBeInTheDocument();
  });
});
