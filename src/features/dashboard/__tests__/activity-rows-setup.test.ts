import { describe, expect, it } from 'vitest';
import { activityRows } from '../lib/activity-rows';

type Activity = Parameters<typeof activityRows>[0][number];
const setup = (id: string, createdAt: string, entityType = 'OnboardingFlow') =>
  ({ id, action: 'ResumeWizard', activityType: 'WizardResume', entityType, entityId: id, propertyId: null, createdAt, urgency: 'Medium', status: 'Pending' }) as unknown as Activity;
const context = {
  t: (key: string) => key, exists: () => true, locale: 'it', hasPermission: () => true, pathOf: (path: string) => path, propertyNames: new Map(),
} as unknown as Parameters<typeof activityRows>[2];

describe('the setup left halfway', () => {
  it('is one line, the newest, whatever the number of its parts', () => {
    const rows = activityRows([setup('a', '2026-12-04T13:20:17Z'), setup('b', '2026-12-05T08:00:00Z'), setup('c', '2026-12-04T13:20:18Z')], [], context);

    expect(rows.map((row) => row.id)).toEqual(['activity-b']);
  });

  it('does not hide another procedure, which opens its own page', () => {
    const rows = activityRows([setup('a', '2026-12-04T13:20:17Z'), setup('d', '2026-12-04T13:20:18Z', 'MarketplaceActivation')], [], context);

    expect(rows).toHaveLength(2);
  });
});
