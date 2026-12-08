import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guestsApi } from '../guests.api';
import { ApiClient } from '../client';

vi.mock('../client');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('guestsApi.getAll: the search never goes in a URL', () => {
  it('posts a phone number in the body, as a read', async () => {
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20 });

    await guestsApi.getAll({ search: '+39 333 1234567', page: 1, pageSize: 20 });

    expect(ApiClient.post).toHaveBeenCalledWith(
      '/guests/search',
      { search: '+39 333 1234567', page: 1, pageSize: 20 },
      { read: true },
    );
    expect(ApiClient.get).not.toHaveBeenCalled();
    const [url] = vi.mocked(ApiClient.post).mock.calls[0];
    expect(url).not.toContain('?');
  });

  it('leaves out an empty search', async () => {
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20 });

    await guestsApi.getAll({ search: '', page: 3 });

    expect(ApiClient.post).toHaveBeenCalledWith('/guests/search', { page: 3 }, { read: true });
  });

  it('has no lookup by e-mail address', () => {
    expect(Object.keys(guestsApi)).not.toContain('getByEmail');
  });
});
