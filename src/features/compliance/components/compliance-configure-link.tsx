import { Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';

interface ComplianceConfigureLinkProps {
  page?: 'portals' | 'tourist-tax';
  /** What is configured there, for who hears the links of the page out of their context. */
  subject: string;
  testId?: string;
}

export function ComplianceConfigureLink({ page, subject, testId = 'compliance-configure' }: ComplianceConfigureLinkProps) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  if (!isOrgBillingAdmin(contexts)) return null;
  return (
    <Button asChild variant="outline" size="sm" className="pointer-coarse:min-h-11">
      <Link to={`${SETTINGS_ROOT}/compliance${page ? `/${page}` : ''}`} aria-label={t('complianceSection.configureSubject', { subject })} data-testid={testId}>
        <Settings aria-hidden="true" className="size-4" />
        {t('complianceSection.configure')}
      </Link>
    </Button>
  );
}
