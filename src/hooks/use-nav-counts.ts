import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { NavCountKey, RouteManifestEntry } from '@/config/route-manifest';
import { useComplianceFineCount, useComplianceSectionCounts } from '@/features/compliance/use-compliance';
import { useCinCompliance } from '@/queries/use-cin';
import { useActivityCount } from '@/queries/internalActivities';
import { totalUnread, useMessageHubUnread } from '@/queries/use-message-hub';
import { useBookingCounts } from '@/queries/use-bookings';
import { useGuestExtraRequestCount } from '@/queries/use-guest-extra-requests';
import { usePaymentsToCollectCount } from '@/queries/use-payments';
import { useSupplierInboxCounts } from '@/queries/supplier/use-inbox';
import { usePendingVerifications } from '@/queries/verification';
import { useStaffNavCounts } from '@/queries/use-admin-console';
import type { StaffNavCounts } from '@/api/admin-console.api';
import { toReview } from '@/features/verification/lib/verification-stage';
import type { ActivationStatus } from '@/types/supplier';
import { useSettingsTodo } from '@/features/settings-center/use-settings-todo';
import { useLongRentDeadlines, useLongRentOverview } from '@/queries/use-long-rent-agenda';
import { useAllLongRentServiceRequests } from '@/queries/use-service-requests';
import { overviewWindow } from '@/features/leases/deadlines/deadlines-model';
import { hostPhaseOf, waitsForLandlord } from '@/features/service-requests/long-rent/long-rent-request-model';
import { todayInRome } from '@/lib/stay-dates';

export type NavCounts = Partial<Record<NavCountKey, number>>;

const STAFF_COUNTS: ReadonlyArray<[NavCountKey, keyof StaffNavCounts]> = [
  ['staffInvoices', 'invoicesToCheck'],
  ['staffDisputes', 'supplierDisputes'],
  ['staffAssist', 'assistRequests'],
  ['staffJobs', 'failedJobs'],
  ['staffWorkspaces', 'workspacesAttention'],
];

export function useNavCounts(entries: readonly RouteManifestEntry[]): NavCounts {
  const directBooking = useCommercialModule('direct-booking');
  const wantsBookingRequests = directBooking && entries.some((entry) => entry.navCount === 'bookingRequests');
  const wantsSupplierRequests = entries.some((entry) => entry.navCount === 'supplierRequests' || entry.navCount === 'supplierDisputes');
  const wantsCompliance = entries.some((entry) => entry.navCount === 'compliance');
  const wantsActivities = entries.some((entry) => entry.navCount === 'activities');
  const wantsMessages = entries.some((entry) => entry.navCount === 'messages');
  const wantsPayments = entries.some((entry) => entry.navCount === 'paymentsToCollect');
  const wantsVerifications = entries.some((entry) => entry.navCount === 'verifications');
  const wantsGuestRequests = entries.some((entry) => entry.navCount === 'guestRequests');
  const wantsSupplierSetup = entries.some((entry) => entry.navCount === 'supplierSetup');
  const wantsSettingsTodo = entries.some((entry) => entry.navCount === 'settingsTodo');
  const settingsTodo = useSettingsTodo(wantsSettingsTodo);
  const wantsLongRentOverview = entries.some((entry) => entry.navCount === 'longRentRents' || entry.navCount === 'longRentLeases');
  const wantsLongRentDeadlines = entries.some((entry) => entry.navCount === 'longRentDeadlines');
  const wantsLongRentRequests = entries.some((entry) => entry.navCount === 'longRentRequests');
  const longRentOverview = useLongRentOverview({ enabled: wantsLongRentOverview });
  // The window of the Panoramica: the same request, so the counter and the page share what they read.
  const longRentDeadlines = useLongRentDeadlines(overviewWindow(todayInRome()), { enabled: wantsLongRentDeadlines });
  const longRentRequests = useAllLongRentServiceRequests('open', { enabled: wantsLongRentRequests });

  const bookingCounts = useBookingCounts({}, { enabled: wantsBookingRequests });
  const paymentsToCollect = usePaymentsToCollectCount(wantsPayments);
  const supplierCounts = useSupplierInboxCounts({ enabled: wantsSupplierRequests, refetchOnMount: true });
  const complianceFines = useComplianceFineCount(wantsCompliance);
  const wantsCin = entries.some((entry) => entry.navCount === 'cin');
  const sectionCounts = useComplianceSectionCounts(entries.some((entry) => entry.navCount === 'alloggiati' || entry.navCount === 'istat'));
  const cinSummary = useCinCompliance(undefined, wantsCin).data?.summary;
  const { stayJourney, staffConsole } = useFeatureFlags().flags;
  const wantsStaff = staffConsole && entries.some((entry) => STAFF_COUNTS.some(([key]) => entry.navCount === key));
  const staffCounts = useStaffNavCounts(wantsStaff);
  const activityCount = useActivityCount({ enabled: wantsActivities && !stayJourney });
  const stayTasks = useStayTasks({}, wantsActivities && stayJourney);
  const unreadMessages = useMessageHubUnread(wantsMessages);
  const verifications = usePendingVerifications(wantsVerifications, true);
  const guestRequests = useGuestExtraRequestCount(wantsGuestRequests);
  // The same query as the activation page (`useSupplierActivation`), so the dot goes away as soon as a step is saved there.
  const supplierActivation = useQuery({
    queryKey: ['supplier', 'activation'],
    queryFn: () => ApiClient.get<ActivationStatus>('/supplier/profile/activation'),
    enabled: wantsSupplierSetup,
  });

  const counts: NavCounts = {};
  if (wantsBookingRequests && bookingCounts.isSuccess && typeof bookingCounts.data?.toConfirm === 'number') {
    counts.bookingRequests = bookingCounts.data.toConfirm;
  }
  if (wantsPayments && paymentsToCollect.isSuccess && typeof paymentsToCollect.data === 'number') {
    counts.paymentsToCollect = paymentsToCollect.data;
  }
  const toAnswer = supplierCounts.data?.toAnswer;
  if (wantsSupplierRequests && typeof toAnswer === 'number') {
    counts.supplierRequests = toAnswer;
  }
  const disputesToAnswer = supplierCounts.data?.disputesToAnswer;
  if (wantsSupplierRequests && typeof disputesToAnswer === 'number') {
    counts.supplierDisputes = disputesToAnswer;
  }
  if (wantsCompliance && typeof complianceFines === 'number') {
    counts.compliance = complianceFines;
  }
  if (sectionCounts) {
    counts.alloggiati = sectionCounts.alloggiatiToSend + sectionCounts.alloggiatiRejected;
    counts.istat = sectionCounts.istatToProve;
  }
  if (wantsCin && cinSummary) counts.cin = cinSummary.missing + cinSummary.invalid;
  // With the stay journey «Da fare» lists the stay tasks, so its counter counts the ones that are up to the person, not the old activities.
  const urgentActivities = stayJourney ? stayTasks.data?.counts.me : activityCount.data?.count;
  if (wantsActivities && typeof urgentActivities === 'number') {
    counts.activities = urgentActivities;
  }
  const unreadCount = totalUnread(unreadMessages.data);
  if (wantsMessages && typeof unreadCount === 'number') {
    counts.messages = unreadCount;
  }
  if (wantsVerifications && Array.isArray(verifications.data)) {
    counts.verifications = toReview(verifications.data).length;
  }
  if (wantsGuestRequests && typeof guestRequests.data === 'number') {
    counts.guestRequests = guestRequests.data;
  }
  const steps = supplierActivation.data?.steps;
  if (wantsSupplierSetup && Array.isArray(steps)) {
    counts.supplierSetup = steps.filter((step) => step.required && step.status === 'pending').length;
  }
  if (wantsSettingsTodo && settingsTodo.items.length > 0) {
    counts.settingsTodo = settingsTodo.items.length;
  }
  if (wantsLongRentOverview && longRentOverview.data) {
    counts.longRentRents = longRentOverview.data.rents.overdue.count;
    counts.longRentLeases = longRentOverview.data.leases.toSign + longRentOverview.data.leases.toRegister;
  }
  if (wantsLongRentDeadlines && longRentDeadlines.data && !longRentDeadlines.isPlaceholderData) {
    counts.longRentDeadlines = longRentDeadlines.data.items.filter((item) => item.isOverdue).length;
  }
  if (wantsLongRentRequests && Array.isArray(longRentRequests.data)) {
    counts.longRentRequests = longRentRequests.data.filter((request) => waitsForLandlord(hostPhaseOf(request))).length;
  }
  if (wantsStaff && staffCounts.data) {
    for (const [key, field] of STAFF_COUNTS) {
      const value = staffCounts.data[field];
      if (typeof value === 'number') counts[key] = value;
    }
  }
  return counts;
}
