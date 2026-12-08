import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrmApi } from '../crm.api';
import { ApiClient } from '../client';

vi.mock('../client');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CrmApi.getGuests: the filters never go in a URL', () => {
  it('posts an e-mail search in the body, as a read', async () => {
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ items: [], totalCount: 0, page: 2, pageSize: 20 });

    await CrmApi.getGuests({ search: 'mario@example.com', page: 2 });

    expect(ApiClient.post).toHaveBeenCalledWith('/crm/guests/search', { search: 'mario@example.com', page: 2 }, { read: true });
    expect(ApiClient.get).not.toHaveBeenCalled();
    const [url] = vi.mocked(ApiClient.post).mock.calls[0];
    expect(url).not.toContain('?');
    expect(url).not.toContain('mario');
  });

  it('posts an empty body when there is no filter', async () => {
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20 });

    await CrmApi.getGuests();

    expect(ApiClient.post).toHaveBeenCalledWith('/crm/guests/search', {}, { read: true });
  });
});
