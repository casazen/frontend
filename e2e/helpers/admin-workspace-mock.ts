import type { Page } from '@playwright/test';
import type { AdminWorkspace } from '../../src/types/admin.types';

export const workspace: AdminWorkspace = {
  id: '60c8fbb5-7742-487b-b63c-c86172d40040', name: 'Casa Test', slug: 'casa-test', orgType: 'Host', isActive: true,
  contactEmail: 'owner@example.test', createdAt: '2026-01-01T00:00:00Z', activeMembers: 2,
  planTier: 'Pro', paidTier: 'Starter', effectiveTier: 'Scale', managedByStripe: false,
  availablePlanTiers: ['Starter'], subscriptionStatus: 'Canceled', currentPeriodEnd: null,
  billingCountry: 'IT', invoiceCount: 1,
};

export async function mockAdminWorkspaces(page: Page, items: AdminWorkspace[] = [workspace]) {
  await page.route('**/api/admin/workspaces**', (route) =>
    route.fulfill({ json: { items, totalCount: items.length, page: 1, pageSize: 20 } }),
  );
}
