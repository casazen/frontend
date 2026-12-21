/**
 * Plan and billing pages of the org (PL-16, A1-36). They exist in the shell of each rental context, so a long-term
 * landlord manages its plan without the short-rent context. The same paths are the allow-list of the Stripe return pages
 * on the backend (`PublicSiteLinks.BillingReturnPagePaths`, `returnPath` of the checkout and of the portal): keep the
 * two lists aligned.
 */
export const BILLING_CONTEXTS = ['short-rent', 'long-rent'] as const;

export type BillingContextKey = (typeof BILLING_CONTEXTS)[number];

export function isBillingContext(value: string | null | undefined): value is BillingContextKey {
  return BILLING_CONTEXTS.some((context) => context === value);
}

/**
 * Plan and billing of the org in the account area (AM-08a): one page where the rental contexts have two. It is among the return pages
 * of Stripe (`BILLING_RETURN_PATHS`, AM-08a-FU1): the checkout and the portal started from it come back to it, with the message of the
 * outcome (`?checkout=`), also for the people who work only in the account area.
 */
export const ACCOUNT_BILLING_PATH = '/app/account/billing';
// Tabs of «Abbonamento CasaZen» with the unified navigation: Stripe still returns to the pages above, which hand over to the tab of their page.
export const ACCOUNT_BILLING_PLAN_PATH = '/app/account/billing/plan';
export const ACCOUNT_BILLING_DETAILS_PATH = '/app/account/billing/details';

export function planPagePath(context: BillingContextKey): string {
  return `/app/${context}/settings/plan`;
}

export function billingPagePath(context: BillingContextKey): string {
  return `/app/${context}/settings/billing`;
}

const BILLING_RETURN_PATHS: ReadonlySet<string> = new Set([
  ...BILLING_CONTEXTS.flatMap((context) => [planPagePath(context), billingPagePath(context)]),
  ACCOUNT_BILLING_PATH,
  "/onboarding",
]);

/**
 * `returnPath` for the checkout and the portal from the current page: the page itself when it is a plan or billing
 * page (the backend accepts nothing else), otherwise `undefined` and the backend default applies.
 */
export function toBillingReturnPath(pathname: string): string | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return BILLING_RETURN_PATHS.has(path) ? path : undefined;
}

function contextOfPath(pathname: string): string | undefined {
  const [, app, context] = pathname.split('/');
  return app === 'app' ? context : undefined;
}

/**
 * Rental context whose plan page a link on `pathname` should open: the context of the current shell when it has the
 * plan pages, otherwise the first rental context of the user (short-rent first), e.g. from the admin or supplier shell.
 * `null` when the user works in no rental context.
 */
export function resolveBillingContext(
  pathname: string,
  userContexts: readonly string[],
): BillingContextKey | null {
  const current = contextOfPath(pathname);
  if (isBillingContext(current)) return current;
  return BILLING_CONTEXTS.find((context) => userContexts.includes(context)) ?? null;
}
