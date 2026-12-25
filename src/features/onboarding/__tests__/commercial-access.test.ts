import { describe, expect, it } from 'vitest';
import { availableWorkspaceFlows, commercialModuleForPath, commercialPartAllowed, commercialRouteAllowed } from '../commercial-access';

const base = { workspaceSubscriptionActive: true, commercialEnabledAddons: [] };

describe('workspace subscription access', () => {
  it.each(['settings/ai', 'settings/assistant', 'settings/agents', 'settings/connected-assistant', 'automations'])('hides %s unless AI is active', route => {
    const path = '/app/short-rent/' + route + '?view=library';
    expect(commercialRouteAllowed(base, path)).toBe(false);
    expect(commercialRouteAllowed({ ...base, commercialEnabledAddons: ['ai'] }, path)).toBe(true);
  });

  it.each(['/app/short-rent/integrations/channel-manager', '/app/short-rent/integrations/octorate'])(
    'puts the channel manager wizard and its callback address %s in the channels module',
    (path) => {
      expect(commercialModuleForPath(path)).toBe('channels');
    },
  );

  it('limits direct publishing to the social page and Meta callback and keeps CRM plans working', () => {
    const profile = { ...base, commercialEnabledAddons: ['social'] };
    for (const path of ['/app/short-rent/crm/social', '/app/short-rent/crm/social/meta-callback?state=test']) {
      expect(commercialRouteAllowed(profile, path)).toBe(true);
      expect(commercialRouteAllowed({ ...base, commercialEnabledAddons: ['crm'] }, path)).toBe(true);
      expect(commercialRouteAllowed(base, path)).toBe(false);
      expect(commercialRouteAllowed({ ...profile, workspaceSubscriptionActive: false }, path)).toBe(false);
    }
    for (const path of ['/app/short-rent/crm/guests', '/app/short-rent/crm/campaigns', '/app/short-rent/crm/templates', '/app/short-rent/settings/marketing']) {
      expect(commercialRouteAllowed(profile, path)).toBe(false);
    }
  });

  it('requires an active subscription for every host workspace, including those created before commercial signup', () => {
    for (const profile of [undefined, {}, { workspaceSubscriptionActive: false, commercialEnabledAddons: ['fiscal'] }]) {
      expect(commercialRouteAllowed(profile, '/app/short-rent')).toBe(false);
      expect(commercialRouteAllowed(profile, '/app/long-rent/leases')).toBe(false);
      expect(commercialRouteAllowed(profile, '/app/account/properties')).toBe(false);
      expect(commercialRouteAllowed(profile, '/app/short-rent/fiscal')).toBe(false);
      expect(commercialPartAllowed(profile, 'fiscalDocuments')).toBe(false);
    }
  });

  it('keeps staff reference data independent of the host compliance add-on', () => {
    expect(commercialRouteAllowed(base, '/app/admin/compliance/tax-rates')).toBe(true);
    expect(commercialRouteAllowed(base, '/app/short-rent/compliance/tax-rates')).toBe(false);
  });

  it('preserves billing, personal profiles and the separate staff and supplier consoles', () => {
    for (const path of ['/app/account/billing?checkout=success', '/app/long-rent/settings/plan', '/app/short-rent/profile', '/app/admin/compliance/tax-rates', '/app/supplier/services']) {
      expect(commercialRouteAllowed(undefined, path)).toBe(true);
    }
  });

  it('includes manual bookings, lease management, the document archive in an active base plan', () => {
    for (const path of ['/app/short-rent/bookings/create', '/app/long-rent/leases', '/app/short-rent/documents']) {
      expect(commercialRouteAllowed(base, path)).toBe(true);
    }
  });

  it.each([
    ['channels', '/app/short-rent/ota'],
    ['channels', '/app/short-rent/channels'],
    ['direct-booking', '/app/short-rent/settings/embed'],
    ['direct-booking', '/app/short-rent/settings/domain'],
    ['direct-booking', '/app/short-rent/settings/site-appearance'],
    ['direct-booking', '/app/short-rent/settings/site-documents'],
    ['direct-booking', '/app/short-rent/settings/payments'],
    ['direct-booking', '/app/short-rent/vetrina'],
    ['identification', '/app/short-rent/bookings/abc/check-in'],
    ['compliance', '/app/short-rent/alloggiati'],
    ['ai', '/app/short-rent/automations'],
    ['ai', '/app/short-rent/settings/assistant'],
    ['operations', '/app/short-rent/interventions/123'],
    ['fiscal', '/app/account/self-billing'],
    ['fiscal', '/app/account/owner-invoices'],
    ['fiscal', '/app/account/owners/abc/financial'],
    ['fiscal', '/app/short-rent/accountant'],
    ['fiscal', '/app/short-rent/fiscal/reports'],
    ['fiscal', '/app/short-rent/fiscal'],
    ['pricing', '/app/short-rent/properties/42/pricing?from=sheet'],
    ['pricing', '/app/short-rent/onboarding/parts/pricesRules'],
    ['pricing', '/app/short-rent/onboarding/parts/prices'],
    ['revenue', '/app/short-rent/reports/revenue'],
    ['revenue', '/app/short-rent/reports/occupancy'],
    ['revenue', '/app/short-rent/reports/channels'],
    ['revenue', '/app/short-rent/reports/downloads'],
    ['revenue', '/app/short-rent/reports/collections'],
    ['revenue', '/app/short-rent/reports/channel-costs'],
    ['compliance', '/app/short-rent/reports/tourist-tax'],
    ['crm', '/app/short-rent/crm/guests'],
    ['crm', '/app/short-rent/settings/marketing'],
  ])('opens %s only when the backend grants it', (code, path) => {
    expect(commercialRouteAllowed(base, path)).toBe(false);
    expect(commercialRouteAllowed({ ...base, commercialEnabledAddons: [code] }, path)).toBe(true);
  });

  it('keeps the prices of the Base plan apart from the reports of the revenue module', () => {
    const basePlan = { ...base, commercialEnabledAddons: ['channels', 'compliance', 'operations', 'pricing'] };
    const reports = ['revenue', 'occupancy', 'channels', 'margins', 'owners', 'downloads', 'collections', 'channel-costs'].map((view) => `/app/short-rent/reports/${view}`);
    expect(commercialRouteAllowed(basePlan, '/app/short-rent/properties/42/pricing')).toBe(true);
    expect(commercialPartAllowed(basePlan, 'pricesRules')).toBe(true);
    for (const path of [...reports, '/app/short-rent/payments/revenue']) {
      expect(commercialModuleForPath(path)).toBe('revenue');
      expect(commercialRouteAllowed(basePlan, path)).toBe(false);
    }
    expect(availableWorkspaceFlows(basePlan)).not.toContain('Reports');
    expect(availableWorkspaceFlows({ ...basePlan, commercialEnabledAddons: ['pricing', 'revenue'] })).toEqual(['Reports']);
  });

  it.each(['/app/short-rent/reports', '/app/short-rent/reports/'])('opens the month report %s with the subscription alone', (path) => {
    expect(commercialRouteAllowed(base, path)).toBe(true);
    expect(commercialRouteAllowed({ ...base, workspaceSubscriptionActive: false }, path)).toBe(false);
  });

  it.each(['setup', 'issuer', 'documents', 'documents/123'])('opens the manual fiscal route %s only for an active workspace', (suffix) => {
    const path = `/app/short-rent/fiscal/${suffix}`;
    expect(commercialRouteAllowed(base, path)).toBe(true);
    expect(commercialRouteAllowed({ ...base, workspaceSubscriptionActive: false }, path)).toBe(false);
  });

  it('checks add-ons on deep links to guided setup and their items', () => {
    expect(commercialRouteAllowed(base, '/app/short-rent/onboarding/parts/pricesRules')).toBe(false);
    expect(commercialPartAllowed(base, 'pricesRules')).toBe(false);
    expect(commercialRouteAllowed(base, '/APP/SHORT-RENT/ONBOARDING/PARTS/pricesRules')).toBe(false);
    expect(commercialPartAllowed(base, 'properties')).toBe(true);
    expect(commercialPartAllowed(base, 'guestRegistration')).toBe(false);
    expect(commercialPartAllowed({ ...base, commercialEnabledAddons: ['compliance'] }, 'guestRegistration')).toBe(true);
  });
});
