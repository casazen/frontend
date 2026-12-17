export const SUPPLIER_PORTAL_BASE = '/app/supplier';

export interface SupplierPortalPaths {
  services: string;
  newService: string;
  service: (id: string) => string;
  draft: (id: string) => string;
  duplicate: (id: string) => string;
  bookingPreview: (serviceId?: string) => string;
  availability: string;
  inbox: string;
  request: (id: string) => string;
  guestOrder: (id: string) => string;
}

export function supplierPortalPaths(base: string, requestsPath = `${base}/inbox`, requestPathOf = (id: string) => `${requestsPath}/${id}`): SupplierPortalPaths {
  const services = `${base}/services`;
  const newService = `${services}/new`;
  return {
    services,
    newService,
    service: (id) => `${services}/${encodeURIComponent(id)}`,
    draft: (id) => `${newService}?bozza=${encodeURIComponent(id)}`,
    duplicate: (id) => `${newService}?duplica=${encodeURIComponent(id)}`,
    bookingPreview: (serviceId) => `${base}/availability?sezione=anteprima${serviceId ? `&servizio=${encodeURIComponent(serviceId)}` : ''}`,
    availability: `${base}/availability`,
    inbox: requestsPath,
    request: requestPathOf,
    guestOrder: (id) => `${requestsPath}#guest-order-${id}`,
  };
}

const OWN = supplierPortalPaths(SUPPLIER_PORTAL_BASE);

export const SERVICES_PATH = OWN.services;
export const NEW_SERVICE_PATH = OWN.newService;
export const servicePath = OWN.service;
export const draftPath = OWN.draft;
export const duplicatePath = OWN.duplicate;
export const bookingPreviewPath = OWN.bookingPreview;
export const ZONE_PATH = '/app/supplier/availability?sezione=regole&zona=1';
export const SHOWCASE_PATH = '/app/supplier/showcase';
export const OWN_SUPPLIER_PORTAL_PATHS = OWN;
