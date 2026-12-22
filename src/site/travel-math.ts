// Art. 1, https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/legge/num/465
// Ordinary guest tax only, in Swiss centimes. Promotion tax is paid by the host.
export const rates = { apartment: 200, hotelHigh: 450, hotel: 420, camp: 310, hostel: 310, hut: 50, portal: 200 };
export type Category = keyof typeof rates;

function integer(value: string, max: number) {
  return /^\d{1,4}$/.test(value) && Number(value) <= max ? Number(value) : -1;
}

function cents(value: string) {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) return -1;
  const [whole, tail = ''] = value.split(/[.,]/);
  return Number(whole) * 100 + Number(tail.padEnd(2, '0'));
}

export function visitorQuote(category: Category, data: Record<'nights' | 'people' | 'young' | 'local' | 'other' | 'paid', string>) {
  const nights = integer(data.nights, 366);
  const people = integer(data.people, 500);
  const excluded = [data.young, data.local, data.other].map(x => integer(x, 500));
  const paid = cents(data.paid);
  if (nights < 1 || people < 1 || excluded.includes(-1) || paid < 0) return null;
  const taxable = people - excluded.reduce((a, b) => a + b, 0);
  if (taxable < 0) return null;
  const total = taxable * nights * rates[category];
  return { taxable, total, balance: total - paid };
}

export function hostQuote(data: Record<'nightly' | 'sold' | 'fixed' | 'variable' | 'first' | 'second', string>) {
  const sold = integer(data.sold, 31);
  const [nightly, fixed, variable, first, second] = [data.nightly, data.fixed, data.variable, data.first, data.second].map(cents);
  if (sold < 0 || nightly <= 0 || Math.min(fixed, variable, first, second) < 0 || Math.max(first, second) > 10000) return null;
  const gross = nightly * sold;
  const costs = fixed + variable * sold;
  function scenario(bps: number) {
    const fee = (amount: number) => Math.round(amount * bps / 10000);
    const breakEven = Array.from({ length: 32 }, (_, n) => n)
      .find(n => nightly * n - fee(nightly * n) >= fixed + n * variable);
    return { commission: fee(gross), margin: gross - costs - fee(gross), breakEven };
  }
  return { gross, costs, first: scenario(first), second: scenario(second) };
}
