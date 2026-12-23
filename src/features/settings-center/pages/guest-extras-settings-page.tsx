import { useSearchParams } from 'react-router-dom';
import { PropertySetupSelection } from '@/features/onboarding/components/guest-portal-setup';

const EXTRAS_STEP = ['extras'] as const;

export function GuestExtrasSettingsPage() {
  const [params] = useSearchParams();
  return (
    <div className="space-y-6" data-testid="settings-guest-extras">
      <PropertySetupSelection initialPropertyId={params.get('propertyId') ?? undefined} initialStep="extras" visibleSteps={EXTRAS_STEP} />
    </div>
  );
}
