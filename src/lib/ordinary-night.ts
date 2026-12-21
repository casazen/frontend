/** Mirrors StayPricing.Lodging. Round each weekend night to a cent before summing. */
export function ordinaryNight(date: string, rate: number, weekendPercent = 0) {
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
  const surcharge = weekday === 5 || weekday === 6 ? weekendPercent : 0;
  const base = Math.round(rate * 100);
  const price = Math.round(base * (10000 + Math.round(surcharge * 100)) / 10000);
  return { base, surcharge, price };
}
