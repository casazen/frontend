import { Banknote, CreditCard, Landmark, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import type { PaymentMethod } from '@/types';

const METHOD_ICONS: Record<PaymentMethod, LucideIcon> = {
  CreditCard,
  BankTransfer: Landmark,
  PayPal: Wallet,
  ApplePay: Smartphone,
  GooglePay: Smartphone,
  CashOnArrival: Banknote,
};

/** How a payment was made: by its logo when the method is a brand that has one (PayPal), otherwise its icon and its name. */
export function PaymentMethodName({ method, name }: { method: string; name: string }) {
  const Icon = Object.hasOwn(METHOD_ICONS, method) ? METHOD_ICONS[method as PaymentMethod] : Wallet;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" data-payment-method={method}>
      <BrandLogo
        brand={method}
        variant="chip"
        label={name}
        className="-my-1"
        fallback={
          <>
            <Icon className="size-4 shrink-0 text-foreground/70" aria-hidden="true" />
            <span className="min-w-0 break-words">{name}</span>
          </>
        }
      />
    </span>
  );
}
