import { useTranslation } from 'react-i18next';
import { Building2, Plus, FileUp } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/use-workspace';
import { LongRentGuide } from '@/features/onboarding/components/long-rent-guide';
import { LONG_RENT_PROPERTY_CREATE_PATH } from '@/features/properties/long-rent/paths';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useLongRentDeadlines, useLongRentOverview } from '@/queries/use-long-rent-agenda';
import { useCurrentUser } from '@/queries/use-users';
import type { LongRentOverview } from '@/types';
import { overviewWindow } from '../deadlines/deadlines-model';
import { monthOfDate } from '../lib/rent-register';
import { OverdueRents } from './overdue-rents';
import { ContractGroups } from './contract-groups';
import { NowBlock } from './now-block';
import { contractsTotal } from './overview-model';
import { RentNumbers } from './rent-numbers';
import { UpcomingDeadlines } from './upcoming-deadlines';

const LEASE_CREATE_PATH = '/app/long-rent/leases/new';

function OverviewBody({ overview, today }: { overview: LongRentOverview; today: string }) {
  const deadlines = useLongRentDeadlines(overviewWindow(today));

  const current = monthOfDate(today);
  const overdue = overview.rents.overdue.count;
  return (
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-2 xl:gap-x-10">
      {(overview.now || (!overdue && !overview.nextDeadline && !overview.leases.expiring && !overview.rents.pending.count)) && (
        <div className="xl:col-span-2"><NowBlock now={overview.now ?? null} today={today} /></div>
      )}
      {overdue > 0 && <OverdueRents month={overview.rentMonth} current={current} count={overdue} />}
      <UpcomingDeadlines deadlines={deadlines.data} isError={deadlines.isError} onRetry={() => void deadlines.refetch()} today={today} />
      <div className="xl:col-span-2">
        <RentNumbers rents={overview.rents} rentMonth={overview.rentMonth} currentMonth={current} />
      </div>
      <div className="xl:col-span-2"><ContractGroups leases={overview.leases} /></div>
    </div>
  );
}

export function LongRentOverviewPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { user } = useCurrentUser();
  const overview = useLongRentOverview();
  const data = overview.data;

  const today = todayInRome();
  const firstName = user?.firstName?.trim();
  const day = formatStayDate(today, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
  const canCreate = hasPermission('long-rent', 'lease.create');
  const canAddProperty = hasPermission('long-rent', 'property.write');

  return (
    <div className="min-w-0 space-y-6 md:space-y-8" data-testid="long-rent-overview">
      <PageHeader
        title={t('longRentOverview.title')}
        description={
          firstName
            ? t('longRentOverview.greeting', { name: firstName, date: day })
            : t('longRentOverview.description', { date: day.charAt(0).toLocaleUpperCase(i18n.language) + day.slice(1) })
        }
        primary={
          canCreate ? { label: t('longRentOverview.actions.createLease'), icon: Plus, to: LEASE_CREATE_PATH, testId: 'long-rent-overview-new-lease' } : undefined
        }
        secondary={
          [
            ...(canCreate && hasPermission('long-rent', 'lease.read') ? [{ label: t('cfDocuments.title'), icon: FileUp, to: '/app/long-rent/documents/upload' }] : []),
            ...(canAddProperty ? [{ label: t('longRentOverview.actions.addProperty'), icon: Building2, to: LONG_RENT_PROPERTY_CREATE_PATH }] : []),
          ]
        }
        mobilePrimary="none"
      />

      {data ? (
        contractsTotal(data.leases) > 0 ? <OverviewBody overview={data} today={today} /> : <LongRentGuide />
      ) : overview.isError ? (
        <ErrorState
          title={t('longRentOverview.loadError')}
          error={overview.error}
          onRetry={() => void overview.refetch()}
          testId="long-rent-overview-error"
        />
      ) : (
        <SkeletonCard lines={4} label={t('longRentOverview.loading')} />
      )}
    </div>
  );
}
