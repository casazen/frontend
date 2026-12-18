import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';

export function useFiscalDocumentsOn(): boolean {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  return hasPermission('short-rent', 'payment.read') && isFeatureEnabled(flags, 'fiscalDocumentIssuance');
}
