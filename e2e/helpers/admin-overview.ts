import type { Page } from '@playwright/test';
import type { AdminOverview } from '../../src/types/admin.types';

export async function mockAdminOverview(page: Page) {
  const overview: AdminOverview = {
    totalUsers: 1248, activeUsers: 1203, totalWorkspaces: 526, activeWorkspaces: 515,
    activeSubscriptions: 410, trialingSubscriptions: 67, pastDueSubscriptions: 4, unpaidSubscriptions: 1,
    sdiQueued: 0, sdiReady: 0, sdiReview: 0, sdiRejected: 0, sdiDelivered: 0, totalInvoices: 2410, taxReview: 6, sdiFailed: 2, sdiManualRequired: 80, sdiPending: 10,
    sdiSubmitted: 2200, sdiManualIssued: 118, monthInvoices: 178, monthGrossEur: 17928.5,
  };
  await page.route('**/api/admin/overview', (route) => route.fulfill({ json: overview }));
}
