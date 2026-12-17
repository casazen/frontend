import { SupplierAvailabilityPage } from '../supplier-availability-page';
import { SupplierServiceDetailPage } from '../services/supplier-service-detail-page';
import { SupplierServiceWizardPage } from '../services/supplier-service-wizard-page';
import { SupplierServicesPage } from '../services/supplier-services-page';
import { DelegatedRequestsPage } from './delegated-requests-page';
import { SupplierDelegationScope } from './supplier-delegation-scope';

export function DelegatedServicesPage() {
  return <SupplierDelegationScope><SupplierServicesPage /></SupplierDelegationScope>;
}

export function DelegatedServiceWizardPage() {
  return <SupplierDelegationScope><SupplierServiceWizardPage /></SupplierDelegationScope>;
}

export function DelegatedServiceDetailPage() {
  return <SupplierDelegationScope><SupplierServiceDetailPage /></SupplierDelegationScope>;
}

export function DelegatedAvailabilityPage() {
  return <SupplierDelegationScope><SupplierAvailabilityPage /></SupplierDelegationScope>;
}

export function DelegatedInboxPage() {
  return <SupplierDelegationScope><DelegatedRequestsPage /></SupplierDelegationScope>;
}
