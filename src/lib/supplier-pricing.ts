/** Prices and quotes are in supplier cents. Apply the 10% once to the whole service, including extras.
 * Stripe payment and refund amounts already include this fee.
 */
export function commissionCents(net: number): number {
  return Math.round(net / 10);
}

export function grossCents(net: number): number {
  return net + commissionCents(net);
}
