import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';
import { endOfMonth, todayInRome } from '@/lib/stay-dates';
import { documentLinkOf } from '@/features/payments/lib/payment-ledger';
import { closePath, periodParam, startOfPeriod, type Period } from '@/features/owner-accounting/owner-accounting-model';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

interface FinancePeriodLinksProps {
  period: Period;
  from: 'accountant' | 'close' | 'withholding';
  includesOwners?: boolean;
}

/** Carry only the selected month between registers. Each register retains its own date basis. */
export function FinancePeriodLinks({ period, from, includesOwners = true }: FinancePeriodLinksProps) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { flags } = useFeatureFlags();
  const { contexts, hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  const agency = includesOwners && flags.agencyTier && hasAccountBillingPage(contexts ?? []);
  const payments = hasPermission?.('short-rent', 'payment.read');
  const currentYear = Number(todayInRome().slice(0, 4));
  const month = '?period=' + periodParam(period);
  const start = startOfPeriod(period);
  const days = 'from=' + start + '&to=' + endOfMonth(start);
  const links: { to: string; label: string }[] = [];
  if (payments) {
    links.push({ to: '/app/short-rent/payments?ledger=1&' + days, label: t('financeFlow.ledger') });
    const documentsPath = documentLinkOf(hasPermission, flags);
    if (documentsPath) links.push({ to: documentsPath + '?' + days, label: t('nav.fiscalDocuments') });
  }
  if (agency && from === 'accountant') links.push({ to: pathOf(closePath(period.year, period.month)), label: t('ownerAccounting.title') });
  if (agency && from !== 'withholding' && period.year <= currentYear && period.year > currentYear - 5) {
    links.push({ to: pathOf('/app/account/withholding' + month), label: t('nav.withholding') });
  }
  if (from !== 'accountant' && payments && flags.accountantPackage) links.push({ to: '/app/short-rent/accountant' + month, label: t('nav.accountant') });
  const allowed = links.filter(link => canOpen(link.to));
  if (!allowed.length) return null;
  return (
    <nav aria-label={t('financeFlow.monthLinks')} className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm" data-testid="finance-period-links">
      {allowed.map(link => <Link key={link.to} className="inline-flex min-h-11 items-center font-medium text-primary-text underline underline-offset-4" to={link.to}>{link.label}</Link>)}
    </nav>
  );
}
