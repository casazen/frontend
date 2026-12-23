import { InstitutionalSenderSettings } from '@/features/settings/organization/institutional-sender-settings';
import { useWorkspace } from '@/hooks/use-workspace';

export function DefaultSenderPage() {
  const { hasPermission } = useWorkspace();
  return (
    <div className="space-y-6" data-testid="settings-default-sender">
      <InstitutionalSenderSettings canWrite={hasPermission('short-rent', 'property.write')} />
    </div>
  );
}
