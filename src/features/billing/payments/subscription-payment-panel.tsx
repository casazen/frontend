import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { loadStripe } from '@stripe/stripe-js';
import { CreditCard, RefreshCw } from 'lucide-react';
import type { CardSetup, OpenSubscriptionInvoice, SubscriptionPaymentScope } from '@/api/subscription-payment.api';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { StripeIntentPayment } from '@/features/public-booking/components/stripe-intent-payment';
import { formatBillingDate } from '@/features/billing/billing-utils';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { stripeLocale } from '@/lib/stripe-appearance';
import {
  usePayInvoice,
  useRefreshSubscriptionPayment,
  useSaveCard,
  useStartCardSetup,
  useSubscriptionPayment,
} from '@/queries/use-subscription-payment';
import { cardLabel, formatAmount, payableTotal, revealSubscriptionPayment, SUBSCRIPTION_PAYMENT_ANCHOR, type PaymentNotice } from './subscription-payment-model';

interface SubscriptionPaymentPanelProps {
  scope: SubscriptionPaymentScope;
  portal?: { open: () => void; pending: boolean };
  reveal?: boolean;
  /** Where the card goes when the page shows it in another column than the invoices to pay. */
  methodSlot?: HTMLElement | null;
}

function intoSlot(slot: HTMLElement | null | undefined, content: ReactNode) {
  return slot ? createPortal(content, slot) : slot === null ? null : content;
}

/**
 * The open invoices of the CasaZen subscription and the card that pays them, inside CasaZen. The card is typed in the Payment
 * Element of Stripe (an iframe), so its data never reaches CasaZen; the server only ever sees the id of the setup Stripe confirmed.
 */
export function SubscriptionPaymentPanel({ scope, portal, reveal, methodSlot }: SubscriptionPaymentPanelProps) {
  const { t, i18n } = useTranslation();
  const query = useSubscriptionPayment(scope);
  const refresh = useRefreshSubscriptionPayment(scope);
  const startSetup = useStartCardSetup(scope);
  const saveCard = useSaveCard(scope);
  const pay = usePayInvoice(scope);
  const [setup, setSetup] = useState<CardSetup | null>(null);
  const [confirmingCard, setConfirmingCard] = useState(false);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const [cardSaved, setCardSaved] = useState(false);
  const [payAfterCard, setPayAfterCard] = useState<string[] | null>(null);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState<PaymentNotice | null>(null);
  const revealed = useRef(false);
  const ready = query.isSuccess;

  useEffect(() => {
    if (!reveal || !ready || revealed.current) return;
    revealed.current = revealSubscriptionPayment();
  }, [reveal, ready]);

  if (query.isError && isAxiosError(query.error) && getProblemCode(query.error.response?.data) === 'billing_no_customer') return null;

  const money = (invoice: Pick<OpenSubscriptionInvoice, 'amountDue' | 'currency'>) => formatAmount(invoice.amountDue, invoice.currency, i18n.language);
  const date = (instant: string | null) => (instant ? formatBillingDate(instant, i18n.language) : '');

  if (query.isPending) {
    return <div id={SUBSCRIPTION_PAYMENT_ANCHOR} tabIndex={-1}><SkeletonCard lines={3} label={t('subscriptionPayment.loading')} /></div>;
  }
  if (query.isError) {
    return (
      <div id={SUBSCRIPTION_PAYMENT_ANCHOR} tabIndex={-1} role="alert" className="space-y-2 text-sm" data-testid="subscription-payment-error">
        <p className="text-destructive">{getProblemMessage(query.error, t) ?? t('subscriptionPayment.loadError')}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>{t('shared.errorFallback.tryAgain')}</Button>
      </div>
    );
  }

  const state = query.data;
  const invoices = state.openInvoices;
  const card = state.card ? cardLabel(state.card, t) : null;
  const numberOf = (id: string) => invoices.find(invoice => invoice.id === id)?.number ?? id;

  const openCardForm = async (thenPay: string[] | null = null) => {
    if (setup || startSetup.isPending || paying) return;
    setCardError(null);
    setCardSaved(false);
    setPayAfterCard(thenPay);
    try {
      setSetup(await startSetup.mutateAsync());
    } catch (error) {
      setCardError(getProblemMessage(error, t) ?? t('subscriptionPayment.method.setupFailed'));
    }
  };

  const closeCardForm = () => {
    setConfirmedId(null);
    setCardError(null);
    setSetup(null);
    setPayAfterCard(null);
  };

  const onCardConfirmed = async (setupIntentId: string) => {
    try {
      setCardError(null);
      setConfirmedId(setupIntentId);
      await saveCard.mutateAsync(setupIntentId);
      setConfirmedId(null);
      setSetup(null);
      setCardSaved(true);
      if (payAfterCard) setConfirm(payAfterCard);
      setPayAfterCard(null);
    } catch (error) {
      setCardError(getProblemMessage(error, t) ?? t('subscriptionPayment.method.setupFailed'));
    }
  };

  // A bank that asks for 3-D Secure leaves the invoice open: the challenge runs in the Stripe window and the webhook settles it.
  const authenticate = async (clientSecret: string): Promise<PaymentNotice['kind']> => {
    const stripe = await loadStripe(state.publishableKey);
    if (!stripe) return 'failed';
    const result = await stripe.handleNextAction({ clientSecret });
    if (result.error) return 'authFailed';
    return result.paymentIntent?.status === 'succeeded' ? 'paid' : 'processing';
  };

  const payInvoices = async (ids: string[]) => {
    setConfirm(null);
    setPaying(true);
    setNotice(null);
    const paid: string[] = [];
    try {
      for (const id of ids) {
        const result = await pay.mutateAsync(id);
        let kind: PaymentNotice['kind'] = result.outcome === 'requires_action' ? 'failed' : result.outcome;
        if (result.outcome === 'requires_action' && result.clientSecret) kind = await authenticate(result.clientSecret);
        if (kind === 'paid') {
          paid.push(numberOf(id));
          continue;
        }
        setNotice({ kind, numbers: paid });
        return;
      }
      setNotice({ kind: 'paid', numbers: paid });
    } catch (error) {
      setNotice({ kind: 'failed', numbers: paid, message: getProblemMessage(error, t) });
    } finally {
      setPaying(false);
      refresh();
    }
  };

  const askToPay = (ids: string[]) => {
    if (!state.card) {
      void openCardForm(ids);
      return;
    }
    setConfirm(ids);
  };

  const confirmTotal = confirm ? payableTotal(invoices, confirm) : null;
  const total = payableTotal(invoices, invoices.map(invoice => invoice.id));

  return (
    <div id={SUBSCRIPTION_PAYMENT_ANCHOR} tabIndex={-1} className="space-y-4 outline-none empty:hidden" data-testid="subscription-payment-panel">
      {invoices.length > 0 && (
        <PlainSection title={t('subscriptionPayment.invoices.title')} count={invoices.length} data-testid="subscription-open-invoices">
          <ul className="divide-y rounded-md border">
            {invoices.map(invoice => (
              <li key={invoice.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 text-sm" data-testid="subscription-open-invoice">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{invoice.number ?? t('subscriptionPayment.invoices.draftNumber')}</p>
                  <p className="text-foreground/70">
                    {t(invoice.fromSubscription ? 'subscriptionPayment.invoices.subscription' : 'subscriptionPayment.invoices.other')}
                    {invoice.periodStart && invoice.periodEnd ? ` · ${date(invoice.periodStart)} – ${date(invoice.periodEnd)}` : ''}
                  </p>
                </div>
                {invoice.dueDate && (
                  <Badge variant={invoice.overdue ? 'destructive' : 'warning'}>
                    {t(invoice.overdue ? 'subscriptionPayment.invoices.overdue' : 'subscriptionPayment.invoices.dueOn', { date: date(invoice.dueDate) })}
                  </Badge>
                )}
                <span className="font-medium tabular-nums">{money(invoice)}</span>
                <Button type="button" size="sm" variant="outline" disabled={paying || startSetup.isPending || !!setup} onClick={() => askToPay([invoice.id])}
                  aria-label={t('subscriptionPayment.invoices.payAria', { number: invoice.number ?? '', amount: money(invoice) })}>
                  {t('subscriptionPayment.invoices.pay', { amount: money(invoice) })}
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p className="min-w-0 flex-1 break-words">{card ? t('subscriptionPayment.invoices.chargeOn', { card }) : t('subscriptionPayment.invoices.noCard')}</p>
            <Button type="button" size="sm" variant="ghost" onClick={refresh} loading={query.isFetching && !paying}>
              <RefreshCw className="size-4" aria-hidden="true" />{t('subscriptionPayment.invoices.refresh')}
            </Button>
            {invoices.length > 1 && total && (
              <Button type="button" onClick={() => askToPay(invoices.map(invoice => invoice.id))} loading={paying} disabled={startSetup.isPending || !!setup} data-testid="subscription-pay-all">
                {t('subscriptionPayment.invoices.payAll', { amount: formatAmount(total.amount, total.currency, i18n.language) })}
              </Button>
            )}
          </div>
          {paying && <p role="status" className="text-sm">{t('subscriptionPayment.outcome.paying')}</p>}
          {notice && <PaymentOutcome notice={notice} onChangeCard={() => void openCardForm()} />}
        </PlainSection>
      )}
      {invoices.length === 0 && notice && <PaymentOutcome notice={notice} onChangeCard={() => void openCardForm()} />}

      {intoSlot(methodSlot, <PlainSection title={t('subscriptionPayment.method.title')} data-testid="subscription-payment-method">
        <div className="space-y-3 text-sm">
          {state.card && card ? (
            <div className="flex flex-wrap items-center gap-2">
              <CreditCard className="size-4" aria-hidden="true" />
              <span className="font-semibold" data-testid="subscription-card">{card}</span>
              {state.card.expMonth && state.card.expYear && (
                <span className="text-foreground/70">{t('subscriptionPayment.method.expires', { month: String(state.card.expMonth).padStart(2, '0'), year: state.card.expYear })}</span>
              )}
            </div>
          ) : (
            <p data-testid="subscription-no-card">{t('subscriptionPayment.method.none')}</p>
          )}
          {state.card && (
            <Badge variant={state.automaticCharge ? 'success' : 'secondary'}>
              {t(state.automaticCharge ? 'subscriptionPayment.method.automatic' : 'subscriptionPayment.method.manual')}
            </Badge>
          )}
          {cardSaved && state.automaticCharge && <p role="status">{t('subscriptionPayment.method.saved')}</p>}
          {setup ? (
            <div className="space-y-3 rounded-md border bg-muted/40 p-4" data-testid="subscription-card-form">
              <p className="font-semibold">{t('subscriptionPayment.method.newCard')}</p>
              <p className="text-sm">{t('subscriptionPayment.method.renewals')}</p>
              {confirmedId ? (
                <Button type="button" loading={saveCard.isPending} onClick={() => void onCardConfirmed(confirmedId)}>
                  {t('subscriptionPayment.method.save')}
                </Button>
              ) : (
                <StripeIntentPayment
                  key={setup.setupIntentId}
                  onProcessingChange={setConfirmingCard}
                  publishableKey={setup.publishableKey}
                  clientSecret={setup.clientSecret}
                  mode="setup"
                  locale={stripeLocale(i18n.language)}
                  returnUrl={window.location.href}
                  submitLabel={t('subscriptionPayment.method.save')}
                  busyLabel={t('subscriptionPayment.method.saving')}
                  onSubmitted={async (status, id) => {
                    if (status === 'succeeded' && id) await onCardConfirmed(id);
                    else setCardError(t('subscriptionPayment.method.notConfirmed'));
                  }}
                  onError={message => setCardError(message)}
                />
              )}
              <p className="text-xs text-foreground/70">{t('subscriptionPayment.method.secure')}</p>
              <Button type="button" variant="ghost" size="sm" disabled={confirmingCard || saveCard.isPending} onClick={closeCardForm}>{t('subscriptionPayment.method.cancel')}</Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" loading={startSetup.isPending} onClick={() => void openCardForm()} data-testid="subscription-card-change">
              {t(state.card ? 'subscriptionPayment.method.change' : 'subscriptionPayment.method.add')}
            </Button>
          )}
          {cardError && <p role="alert" className="text-destructive">{cardError}</p>}
          <p className="text-xs text-foreground/70">{t('subscriptionPayment.method.privacy')}</p>
          {portal && (
            <Button type="button" variant="ghost" size="sm" className="h-auto min-h-11 whitespace-normal px-0 underline underline-offset-4"
              onClick={portal.open} loading={portal.pending} data-testid="billing-portal-button">
              {t('subscriptionPayment.portal')}
            </Button>
          )}
        </div>
      </PlainSection>)}

      {!!state.paidInvoices?.length && (
        <PlainSection title={t('subscriptionPayment.history.title')}>
          <p className="text-sm text-foreground/70">{t('subscriptionPayment.history.note')}</p>
          <ul className="divide-y rounded-md border">
            {state.paidInvoices.map(invoice => (
              <li key={invoice.number} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm">
                <span className="font-semibold">{invoice.number}</span>
                <span>{date(invoice.paidAt)}</span>
                <span className="ml-auto">{formatAmount(invoice.amountPaid, invoice.currency, i18n.language)}</span>
                {invoice.pdfUrl?.startsWith('https://pay.stripe.com/') && (
                  <a href={invoice.pdfUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4"
                    aria-label={t('subscriptionPayment.history.download', { number: invoice.number })}>PDF</a>
                )}
              </li>
            ))}
          </ul>
        </PlainSection>
      )}

      {confirm && confirmTotal && card && (
        <ConfirmationDialog
          open
          onOpenChange={open => { if (!open) setConfirm(null); }}
          title={t('subscriptionPayment.confirm.title', { count: confirm.length })}
          description={t('subscriptionPayment.confirm.description', { amount: formatAmount(confirmTotal.amount, confirmTotal.currency, i18n.language), card })}
          confirmLabel={t('subscriptionPayment.confirm.pay', { amount: formatAmount(confirmTotal.amount, confirmTotal.currency, i18n.language) })}
          isLoading={paying}
          onConfirm={() => void payInvoices(confirm)}
        />
      )}
    </div>
  );
}

function PaymentOutcome({ notice, onChangeCard }: { notice: PaymentNotice; onChangeCard: () => void }) {
  const { t } = useTranslation();
  const paid = notice.numbers.length > 0 ? t('subscriptionPayment.outcome.paid', { count: notice.numbers.length, numbers: notice.numbers.join(', ') }) : null;
  if (notice.kind === 'paid') return <p role="status" className="text-sm" data-testid="subscription-payment-outcome">{paid}</p>;
  const problem = notice.kind === 'failed' ? notice.message ?? t('subscriptionPayment.outcome.failed') : t(`subscriptionPayment.outcome.${notice.kind}`);
  const refused = notice.kind === 'declined' || notice.kind === 'authFailed';
  return (
    <div role={refused || notice.kind === 'failed' ? 'alert' : 'status'} className="space-y-2 text-sm" data-testid="subscription-payment-outcome">
      {paid && <p>{paid}</p>}
      <p className={refused ? 'text-destructive' : undefined}>{problem}</p>
      {refused && <Button type="button" size="sm" variant="outline" onClick={onChangeCard}>{t('subscriptionPayment.method.change')}</Button>}
    </div>
  );
}
