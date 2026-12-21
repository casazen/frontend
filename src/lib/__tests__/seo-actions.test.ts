import { afterEach, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { trackAction } from '../seo-actions';
import { writeConsentChoice } from '../cookie-consent';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ ApiClient: { post } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  history.replaceState(null, '', '/');
});

it('attributes a consented guide hop without personal query parameters or receipts', async () => {
  post.mockRejectedValue(new Error('offline'));

  vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test/api');
  history.replaceState(null, '', '/p/affitti-brevi/lombardia/como?name=Alice');
  trackAction('guide_to_pms');
  expect(post).not.toHaveBeenCalled();
  writeConsentChoice('accepted');
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://chatgpt.com/?q=Alice');
  trackAction('guide_to_pms');
  history.replaceState(null, '', '/affitti-brevi');
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(location.origin + '/p/affitti-brevi/lombardia/como');
  trackAction('demo_start');
  trackAction('invite_click');
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  const bodies = post.mock.calls.map(call => call[1]);
  expect(bodies.map(b => b.event)).toEqual(['guide_to_pms', 'demo_start', 'invite_click']);
  expect(bodies.every(b => b.source === 'assistant' && b.path === '/p/affitti-brevi/lombardia/como')).toBe(true);
  expect(new Set(bodies.map(b => b.actionId)).size).toBe(3);
  expect(JSON.stringify(bodies)).not.toContain('Alice');
  writeConsentChoice('rejected');
  trackAction('invite_click');
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  expect(sessionStorage.getItem('casazen:seo-entry')).toBeNull();
});
