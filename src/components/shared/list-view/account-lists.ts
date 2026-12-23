const ACCOUNT_LISTS: ReadonlySet<string> = new Set(['org-people', 'account-properties']);

/** The lists of Amministrazione: one row of filters on the page and the table in a card of its own. */
export function isAccountList(key: string): boolean {
  return ACCOUNT_LISTS.has(key);
}
