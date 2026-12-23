import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import type { InternalActivity } from '@/api/internal-activities.api';
import { ActivityCard } from '../ActivityCard';

vi.mock('@/queries/internalActivities', () => ({ useUpdateActivityStatus: () => ({ mutate: vi.fn(), isPending: false }) }));

function activity(overrides: Partial<InternalActivity>): InternalActivity {
  return {
    id: 'a-1',
    orgId: 'org-1',
    propertyId: 'prop-1',
    bookingId: null,
    staffUserId: 'staff-1',
    activityType: 'Cleaning',
    internalRate: null,
    rechargeToOwner: false,
    status: 'Pending',
    notes: null,
    scheduledAt: '2026-12-05T09:00:00Z',
    completedAt: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdByUserId: null,
    ...overrides,
  };
}

function renderCard(overrides: Partial<InternalActivity>) {
  return render(
    <I18nextProvider i18n={i18n}>
      <ActivityCard activity={activity(overrides)} />
    </I18nextProvider>,
  );
}

describe('ActivityCard', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([
    ['Cleaning', 'lucide-sparkles'],
    ['Maintenance', 'lucide-wrench'],
    ['CheckIn', 'lucide-key-round'],
  ])('ActivityCard_%s_HasThePictureOfItsKindOfWork', (activityType, iconClass) => {
    const { container } = renderCard({ activityType });

    const picture = container.querySelector('[data-activity-icon]');
    expect(picture).toHaveAttribute('aria-hidden', 'true');
    expect(picture?.querySelector('svg')).toHaveClass(iconClass);
  });

  it.each([
    ['Pending', 'In attesa'],
    ['InProgress', 'In corso'],
    ['Completed', 'Completata'],
  ])('ActivityCard_Status%s_IsChosenWithItsWords', (status, words) => {
    renderCard({ status });

    expect(screen.getByTestId('activity-status-select')).toHaveDisplayValue(words);
  });

  it('ActivityCard_Property_IsSaidWithItsNameAndNeverWithItsId', () => {
    const { container } = renderCard({});
    expect(screen.getByTestId('activity-property')).toHaveTextContent('Immobile non disponibile');
    expect(container).not.toHaveTextContent('prop-1');
  });
});
