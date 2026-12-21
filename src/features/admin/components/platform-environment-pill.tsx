import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Which environment the invoices of CasaZen go to: in production they are real submissions to the SDI, with fiscal value. */
export function PlatformEnvironmentPill({ sandbox }: { sandbox: boolean }) {
  const { t } = useTranslation();
  return (
    <span data-testid="platform-environment" className={cn(
      'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
      sandbox ? 'border-info-border bg-info-soft text-info-foreground' : 'border-success-border bg-success-soft text-success-foreground',
    )}>
      {t(sandbox ? 'admin.billing.environment.test' : 'admin.billing.environment.live')}
    </span>
  );
}
