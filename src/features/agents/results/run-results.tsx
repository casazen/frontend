import type { AgentRunDetail } from '@/types/agents.types';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useWorkspace } from '@/hooks/use-workspace';
import { BookingsResult } from './bookings-result';
import { ComplianceResult } from './compliance-result';
import { HomeResult } from './home-result';
import { PayoutsResult } from './payouts-result';
import { resultsOf } from './proof-model';
import { ReportResult } from './report-result';
import { StatementResult } from './statement-result';
import { useCanOpen } from './use-can-open';

const ISTAT_MONTH = 'istat-month';

/** What the specialists did, shown where the person looks for it: each result reads the same data as its own page. */
export default function RunResults({ run }: { run: Pick<AgentRunDetail, 'steps'> }) {
  const canOpen = useCanOpen();
  const { contexts, hasPermission } = useWorkspace();
  // The money of the owners is for who administers the organization, as in its own pages.
  const seesOwners = canOpen('/app/account/owner-close/statement') && isOrgBillingAdmin(contexts);
  // The numbers of the month are for who works on the houses and reads their guests, as their address asks: any other file is about the money of the owners.
  const seesReport = (name: string) => (name === ISTAT_MONTH ? hasPermission('short-rent', 'property.write') && hasPermission('short-rent', 'guest.read') : seesOwners);
  return resultsOf(run.steps).map((result) => {
    switch (result.kind) {
      case 'bookings':
        return canOpen('/app/short-rent/bookings') ? <BookingsResult key={result.url} url={result.url} query={result.query} /> : null;
      case 'compliance':
        return canOpen('/app/short-rent/compliance') ? <ComplianceResult key={result.url} url={result.url} /> : null;
      case 'home':
        return canOpen('/app/short-rent/properties') ? <HomeResult key={result.url} url={result.url} propertyId={result.propertyId} /> : null;
      case 'payouts':
        return seesOwners && canOpen('/app/account/owner-close/payouts') ? <PayoutsResult key={result.url} payouts={result} /> : null;
      case 'report':
        return seesReport(result.name) ? <ReportResult key={result.url} report={result} /> : null;
      default:
        return seesOwners
          ? <StatementResult key={result.url} url={result.url} ownerId={result.ownerId} period={result.period} /> : null;
    }
  });
}
