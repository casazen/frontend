import { test, expect, type Page } from '@playwright/test';

const primary = { id: '10000000-0000-4000-8000-000000000001', name: 'Primary', primary: true };
const demo = { id: '20000000-0000-4000-8000-000000000002', name: 'Demo', primary: false };

async function checkTransport(page: Page, selected?: string) {
  const [api, hub] = await Promise.all([
    page.waitForRequest('**/api/users/me'),
    page.waitForRequest('**/hubs/notifications/negotiate*'),
    page.getByRole('button', { name: 'Probe' }).click(),
  ]);
  expect(api.headers().authorization).toBe('Bearer same-test-token');
  expect(api.headers()['x-demo-workspace']).toBe(selected);
  expect(hub.headers().authorization).toBe(api.headers().authorization);
  expect(new URL(hub.url()).searchParams.getAll('demoWorkspace')).toEqual(selected ? [selected] : []);
}

test('two tabs keep independent HTTP and SignalR selections across reload, reset and revocation', async ({ context, page }) => {
  const other = await context.newPage();
  let options = [primary, demo];
  await context.route('**/src/hooks/use-auth.ts*', route => route.fulfill({
    contentType: 'text/javascript',
    body: "export const useAuth = () => ({kind:'auth0',isAuthenticated:true,user:{sub:'auth0|test'}});",
  }));
  await context.route('**/api/users/me/workspaces', route => {
    expect(route.request().headers()['x-demo-workspace']).toBeUndefined();
    return route.fulfill({ json: options });
  });
  await context.route('**/api/users/me', route => route.fulfill({ json: {} }));
  await context.route('**/hubs/notifications/negotiate*', route => route.fulfill({ json: { error: 'end of probe' } }));

  await Promise.all([page, other].map(tab => tab.goto('/e2e/fixtures/workspace-tabs.html')));
  await page.getByRole('button', { name: primary.name }).click();
  await other.getByRole('button', { name: demo.name }).click();
  await Promise.all([checkTransport(page), checkTransport(other, demo.id)]);
  await Promise.all([page.reload(), other.reload()]);
  await Promise.all([checkTransport(page), checkTransport(other, demo.id)]);

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('button', { name: demo.name })).toBeVisible();
  await other.reload();
  await checkTransport(other, demo.id);
  options = [primary];
  await other.reload();
  await checkTransport(other);
  expect(await other.evaluate(() => sessionStorage.getItem('cz-workspace'))).toBeNull();
});
