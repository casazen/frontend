import { FlaskConical, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Which environment the invoices of CasaZen go to: in production they are real submissions to the SDI, with fiscal value. */
export function PlatformEnvironmentPill({ sandbox }: { sandbox: boolean }) {
  const { t } = useTranslation();
  const Icon = sandbox ? FlaskConical : TriangleAlert;
  return (
    <span data-testid="platform-environment" className={cn(
      'inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
      sandbox ? 'border-info-foreground bg-info-soft text-info-foreground' : 'border-warning-foreground bg-warning-soft text-warning-foreground',
    )}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {t(sandbox ? 'admin.billing.environment.test' : 'admin.billing.environment.live')}
    </span>
  );
}
