import { beforeEach, describe, expect, it, vi } from 'vitest';
import { publicMarketingApi } from '@/api/public-marketing.api';
import { reportMarketingVisit } from '../marketing-visit';

vi.mock('@/api/public-marketing.api', () => ({ publicMarketingApi: { visit: vi.fn() } }));

beforeEach(() => {
  vi.mocked(publicMarketingApi.visit).mockReset().mockResolvedValue(undefined);
});

describe('marketing visit beacon', () => {
  it('reports a landing tagged by CasaZen once per content', () => {
    reportMarketingVisit('?utm_source=casazen&utm_medium=facebook&utm_campaign=6F9619FF-8B86-D011-B42D-00C04FC964FF');
    reportMarketingVisit('?utm_source=casazen&utm_campaign=6f9619ff-8b86-d011-b42d-00c04fc964ff');
    expect(publicMarketingApi.visit).toHaveBeenCalledTimes(1);
    expect(publicMarketingApi.visit).toHaveBeenCalledWith('6F9619FF-8B86-D011-B42D-00C04FC964FF');
  });

  it('ignores another source, a campaign that is not an id and a page without tags', () => {
    reportMarketingVisit('?utm_source=newsletter&utm_campaign=1b4e28ba-2fa1-11d2-883f-0016d3cca427');
    reportMarketingVisit('?utm_source=casazen&utm_campaign=summer-2027');
    reportMarketingVisit('');
    expect(publicMarketingApi.visit).not.toHaveBeenCalled();
  });

  it('never lets a failed count reach the page', async () => {
    vi.mocked(publicMarketingApi.visit).mockRejectedValue(new Error('offline'));
    expect(() => reportMarketingVisit('?utm_source=casazen&utm_campaign=1b4e28ba-2fa1-11d2-883f-0016d3cca427')).not.toThrow();
    await Promise.resolve();
  });
});
