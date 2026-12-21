import { afterEach, describe, expect, it } from 'vitest';
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import {
  SUPPLIER_DELEGATION_HEADER,
  attachSupplierDelegation,
  isDelegableUrl,
  setSupplierDelegation,
} from '../supplier-delegation';

const DELEGATION = { trustedSupplierId: 'ts-1', supplierOrgId: 'org-supplier', supplierName: 'TEST Giardini' };

function configFor(url: string): InternalAxiosRequestConfig {
  return { url, headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
}

describe('supplier delegation header', () => {
  afterEach(() => setSupplierDelegation(null));

  it.each([
    '/supplier/services',
    'supplier/availability/hours',
    '/supplier/inbox/accept',
    '/service-requests/abc/take',
    '/service-requests/abc/start',
    '/service-requests/abc/checklist',
    '/service-requests/abc/photos?phase=Before',
    '/service-requests/abc/complete',
  ])('treats %s as a supplier route the agency may open on the supplier’s behalf', (url) => {
    expect(isDelegableUrl(url)).toBe(true);
  });

  it.each(['/trusted-suppliers', '/suppliers/marketplace', '/service-requests/abc', '/service-requests/abc/take-over', '/service-requests/abc/photos/private', '/service-requests/abc/pay', '/me'])(
    'leaves %s to the agency itself',
    (url) => {
      expect(isDelegableUrl(url)).toBe(false);
    },
  );

  it('adds the supplier only while a delegation is open, and only to supplier routes', () => {
    expect(attachSupplierDelegation(configFor('/supplier/services')).headers.get(SUPPLIER_DELEGATION_HEADER)).toBeUndefined();

    setSupplierDelegation(DELEGATION);
    expect(attachSupplierDelegation(configFor('/supplier/services')).headers.get(SUPPLIER_DELEGATION_HEADER)).toBe('org-supplier');
    expect(attachSupplierDelegation(configFor('/trusted-suppliers')).headers.get(SUPPLIER_DELEGATION_HEADER)).toBeUndefined();

    setSupplierDelegation(null);
    expect(attachSupplierDelegation(configFor('/supplier/services')).headers.get(SUPPLIER_DELEGATION_HEADER)).toBeUndefined();
  });
});
