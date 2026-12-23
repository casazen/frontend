import { lazy } from 'react';
import { registerDetail } from '@/components/shared/detail-drawer/detail-registry';
import { SWISS_LAYER_KIND } from '@/features/compliance/swiss/swiss-layer-address';
import { TICINO_LAYER_KIND } from '@/features/compliance/ticino/ticino-layer-address';
import { GUEST_REGISTER_LAYER_KIND } from '@/features/properties/lib/guest-register-address';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { PAYMENT_DRAWER_KIND, paymentFullPageHref } from '@/features/payments/lib/payment-panels';
import { GUEST_DRAWER_KIND, guestPagePath } from '@/features/guests/lib/guest-panel';
import { CRM_PROFILE_DRAWER_KIND, crmProfileFullPageHref } from '@/features/crm/profiles/profile-panel';
import { longRentTenantPath, TENANT_DRAWER_KIND } from '@/features/leases/tenants/paths';
import { SERVICE_DISPUTE_DRAWER_KIND, SERVICE_PAYMENT_DRAWER_KIND } from '@/features/admin/service-payments/paths';
import { LONG_RENT_REQUEST_DRAWER_KIND, longRentRequestPath } from '@/features/service-requests/long-rent/paths';

/**
 * What the detail drawer (UI-15) can show, in the one file the shell loads: a kind exists only once its module has run, and
 * the pages are lazy chunks, so a link with `?detail=booking:…` or a Home that opens a booking would find nothing unless the
 * kind were registered here. Each content is a `lazy` component: the registration is a few lines, the content is fetched when
 * the drawer opens.
 */
registerDetail('booking', {
  title: 'detailDrawer.booking.title',
  Content: lazy(() => import('@/features/bookings/booking-drawer').then((module) => ({ default: module.BookingDrawerContent }))),
  pageHref: (id) => `/app/short-rent/bookings/${id}`,
});

registerDetail('ical', {
  title: lazy(() => import('@/features/bookings/calendar-item-drawers').then((module) => ({ default: module.BlockDrawerTitle }))),
  Content: lazy(() => import('@/features/bookings/calendar-item-drawers').then((module) => ({ default: module.IcalDrawerContent }))),
});

registerDetail('block', {
  title: lazy(() => import('@/features/bookings/calendar-item-drawers').then((module) => ({ default: module.BlockDrawerTitle }))),
  Content: lazy(() => import('@/features/bookings/calendar-item-drawers').then((module) => ({ default: module.BlockDrawerContent }))),
});

registerDetail('intervention', {
  look: 'desk',
  title: lazy(() => import('@/features/service-requests/interventions/intervention-drawer').then((module) => ({ default: module.InterventionDrawerTitle }))),
  Content: lazy(() => import('@/features/service-requests/interventions/intervention-drawer').then((module) => ({ default: module.InterventionDrawerContent }))),
  pageHref: (id) => interventionPath(id),
});

registerDetail(TICINO_LAYER_KIND, {
  title: lazy(() => import('@/features/compliance/ticino/ticino-notification-layer').then((module) => ({ default: module.TicinoLayerTitle }))),
  Content: lazy(() => import('@/features/compliance/ticino/ticino-notification-layer').then((module) => ({ default: module.TicinoLayerContent }))),
  width: 'wide',
});

registerDetail(SWISS_LAYER_KIND, {
  title: lazy(() => import('@/features/compliance/swiss/swiss-notification-layer').then((module) => ({ default: module.SwissLayerTitle }))),
  Content: lazy(() => import('@/features/compliance/swiss/swiss-notification-layer').then((module) => ({ default: module.SwissLayerContent }))),
  width: 'wide',
});

registerDetail(GUEST_REGISTER_LAYER_KIND, {
  title: lazy(() => import('@/features/properties/components/guest-register-layer').then((module) => ({ default: module.GuestRegisterLayerTitle }))),
  Content: lazy(() => import('@/features/properties/components/guest-register-layer').then((module) => ({ default: module.GuestRegisterLayerContent }))),
});

registerDetail(PAYMENT_DRAWER_KIND, {
  title: lazy(() => import('@/features/payments/payment-drawer').then((module) => ({ default: module.PaymentDrawerTitle }))),
  Content: lazy(() => import('@/features/payments/payment-drawer').then((module) => ({ default: module.PaymentDrawerContent }))),
  width: 'wide',
  pageHref: paymentFullPageHref,
});

registerDetail(GUEST_DRAWER_KIND, {
  title: lazy(() => import('@/features/guests/guest-drawer').then((module) => ({ default: module.GuestDrawerTitle }))),
  Content: lazy(() => import('@/features/guests/guest-drawer').then((module) => ({ default: module.GuestDrawerContent }))),
  width: 'wide',
  pageHref: guestPagePath,
});

registerDetail(CRM_PROFILE_DRAWER_KIND, {
  title: lazy(() => import('@/features/crm/profiles/profile-drawer').then((module) => ({ default: module.CrmProfileDrawerTitle }))),
  Content: lazy(() => import('@/features/crm/profiles/profile-drawer').then((module) => ({ default: module.CrmProfileDrawerContent }))),
  width: 'wide',
  pageHref: crmProfileFullPageHref,
});

registerDetail(TENANT_DRAWER_KIND, {
  title: lazy(() => import('@/features/leases/tenants/tenant-drawer').then((module) => ({ default: module.TenantDrawerTitle }))),
  Content: lazy(() => import('@/features/leases/tenants/tenant-drawer').then((module) => ({ default: module.TenantDrawerContent }))),
  width: 'wide',
  pageHref: longRentTenantPath,
});

registerDetail(LONG_RENT_REQUEST_DRAWER_KIND, {
  title: lazy(() => import('@/features/service-requests/long-rent/long-rent-request-drawer').then((module) => ({ default: module.LongRentRequestDrawerTitle }))),
  Content: lazy(() => import('@/features/service-requests/long-rent/long-rent-request-drawer').then((module) => ({ default: module.LongRentRequestDrawerContent }))),
  width: 'wide',
  pageHref: longRentRequestPath,
});

registerDetail(SERVICE_DISPUTE_DRAWER_KIND, {
  look: 'desk',
  title: lazy(() => import('@/features/admin/service-disputes/service-dispute-drawer').then((module) => ({ default: module.ServiceDisputeDrawerTitle }))),
  Content: lazy(() => import('@/features/admin/service-disputes/service-dispute-drawer').then((module) => ({ default: module.ServiceDisputeDrawerContent }))),
});

registerDetail(SERVICE_PAYMENT_DRAWER_KIND, {
  look: 'desk',
  title: lazy(() => import('@/features/admin/service-payments/service-payment-drawer').then((module) => ({ default: module.ServicePaymentDrawerTitle }))),
  Content: lazy(() => import('@/features/admin/service-payments/service-payment-drawer').then((module) => ({ default: module.ServicePaymentDrawerContent }))),
});
