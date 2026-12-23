import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { CircleCheck, Clock, Copy, Link2, Lock, Minus, Plus, Receipt, Store, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useSeePlanPath } from '@/features/settings-center/use-see-plan-path';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemCode } from '@/lib/api-errors';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { useBookingOwnerNet, useBookingPaymentLink } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import type { BookingMoney, BookingMoneyLine, BookingOwnerNet, OwnerNetAdjustment } from '@/types/booking-workspace.types';
import { BookingFiscalDocuments } from '../components/booking-fiscal-documents';
import { useFiscalDocumentsOn } from '../lib/fiscal-documents-on';
import { BookingLedgerSection } from '../components/booking-ledger-section';

interface Props {
  booking: Booking;
  money: BookingMoney;
  onRecordPayment?: () => void;
}

/** Two questions, one per column: what is owed and to whom, and what already came in. «Da incassare» is one term, Totale − Incassato. */
export function BookingPaymentsWorkspace({ booking, money, onRecordPayment }: Props) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const amount = (value: number) => formatCurrency(value, money.currency);
  const fromChannel = money.lines.filter((line) => line.payer === 'Channel').reduce((sum, line) => sum + line.amount, 0);
  const fromGuest = money.lines.filter((line) => line.payer === 'Guest').reduce((sum, line) => sum + line.amount, 0);
  const documentsOn = useFiscalDocumentsOn();
  const fiscalColumn = money.lines.some((line) => line.fiscalDocument !== undefined);

  return (
    <div className="min-w-0 space-y-5" data-testid="booking-payments-workspace" data-guide="payment">
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <h2 className="font-display text-xl font-medium text-[var(--ink-800)]">{t('bookingWorkspace.payments.owedTitle')}</h2>
          <Panel flush icon={Receipt} title={t('bookingWorkspace.payments.charges')}>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-[var(--stone-50)] text-left text-xs text-foreground/70">
                  <th scope="col" className="px-2 py-2.5 first:ps-4 sm:px-4 font-semibold">{t('bookingWorkspace.payments.item')}</th>
                  <th scope="col" className="px-2 py-2.5 first:ps-4 sm:px-4 text-right font-semibold">{t('bookingWorkspace.payments.amount')}</th>
                  <th scope="col" className="px-2 py-2.5 first:ps-4 sm:px-4 font-semibold">{t('bookingWorkspace.payments.collector')}</th>
                  {fiscalColumn && <th scope="col" className="px-2 py-2.5 first:ps-4 sm:px-4 font-semibold">{t('bookingWorkspace.payments.fiscal.title')}</th>}
                </tr>
              </thead>
              <tbody>
                {money.lines.map((line, index) => (
                  <tr key={`${line.kind}-${index}`} className="border-b border-[var(--stone-100)]">
                    <th scope="row" className="px-2 py-3 first:ps-4 sm:px-4 text-left font-medium">{line.label}</th>
                    <td className="px-2 py-3 first:ps-4 sm:px-4 text-right font-semibold tabular-nums">{amount(line.amount)}</td>
                    <td className="px-2 py-3 first:ps-4 sm:px-4 text-muted-foreground">{t(`bookingWorkspace.payments.payer.${line.payer}`)}</td>
                    {fiscalColumn && <td className="px-2 py-3 first:ps-4 sm:px-4" data-testid={`booking-money-fiscal-${index}`}><FiscalState line={line} /></td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[var(--stone-50)]">
                  <th scope="row" className="px-2 py-3 first:ps-4 sm:px-4 text-left font-semibold">{t('bookingWorkspace.payments.total')}</th>
                  <td className="px-2 py-3 first:ps-4 sm:px-4 text-right font-bold tabular-nums">{amount(money.total)}</td>
                  <td className="px-2 py-3 first:ps-4 sm:px-4 text-xs text-muted-foreground" colSpan={fiscalColumn ? 2 : undefined}>
                    {t('bookingWorkspace.payments.split', { channel: amount(fromChannel), guest: amount(fromGuest) })}
                  </td>
                </tr>
              </tfoot>
            </table></div>
          </Panel>

          {money.channelCommission !== null && (
            <Panel icon={Store} title={t('bookingWorkspace.payments.commissionTitle')}>
              <dl className="space-y-2 text-sm">
                <Row label={t('bookingWorkspace.payments.commission')} value={`−${amount(money.channelCommission)}`} />
                {money.expectedPayout && (
                  <Row
                    strong
                    label={money.expectedPayout.expectedOn
                      ? t('bookingWorkspace.payments.payoutOn', { date: formatDate(money.expectedPayout.expectedOn) })
                      : t('bookingWorkspace.payments.payout')}
                    value={amount(money.expectedPayout.amount)}
                  />
                )}
              </dl>
            </Panel>
          )}

          {flags.ownerBookingNet && <OwnerNetPanel bookingId={booking.id} />}
        </div>

        <div className="min-w-0 space-y-4">
          <h2 className="font-display text-xl font-medium text-[var(--ink-800)]">{t('bookingWorkspace.payments.collectedTitle')}</h2>
          <Panel icon={Wallet} title={t('bookingWorkspace.payments.balance')}>
            {money.total > 0 && (
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-success" style={{ width: `${Math.round(Math.min(1, Math.max(0, money.collected / money.total)) * 100)}%` }} />
              </div>
            )}
            <dl className="space-y-2 text-sm">
              <Row label={t('bookingWorkspace.payments.total')} value={amount(money.total)} />
              <Row label={t('bookingWorkspace.payments.collected')} value={amount(money.collected)} />
              <div className={cn('space-y-1.5 rounded-md border px-3.5 py-3', money.toCollect > 0 ? 'border-warning-border bg-warning-soft' : 'border-success-border bg-success-soft')}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <dt className="font-semibold">{t('bookingWorkspace.toCollect')}</dt>
                  <dd className="text-xl font-bold tabular-nums" data-testid="booking-money-to-collect">{amount(money.toCollect)}</dd>
                </div>
                {money.toCollect > 0 && (
                  <>
                    <Row label={t('bookingWorkspace.payments.fromGuest')} value={amount(money.toCollectFromGuest)} />
                    <Row label={t('bookingWorkspace.payments.fromChannel')} value={amount(money.toCollectFromChannel)} />
                  </>
                )}
              </div>
            </dl>
          </Panel>

          <BookingLedgerSection
            bookingId={booking.id}
            channel={booking.source}
            showDocuments={!documentsOn}
            title={t('bookingWorkspace.payments.ledger')}
            action={onRecordPayment && (
              <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={onRecordPayment}>
                <Plus aria-hidden="true" className="size-4" />{t('bookingWorkspace.recordPayment')}
              </Button>
            )}
          />

          <PaymentLinkPanel booking={booking} money={money} />

          {flags.bookingDeposits && <ClosedSection title={t('bookingWorkspace.payments.deposit')} state={t('bookingWorkspace.payments.noDeposit')} />}
          {flags.bookingDueDates && <ClosedSection title={t('bookingWorkspace.payments.dueDates')} state={t('bookingWorkspace.payments.noDueDates')} />}
        </div>
      </div>
      <BookingFiscalDocuments booking={booking} />
    </div>
  );
}

const FISCAL_VIEW = { Issued: { tone: 'success', icon: CircleCheck }, ToIssue: { tone: 'warning', icon: Clock }, NotRequired: { tone: 'neutral', icon: Minus } } as const;

function FiscalState({ line }: { line: BookingMoneyLine }) {
  const { t } = useTranslation();
  if (!line.fiscalDocument) return <span className="text-muted-foreground">—</span>;
  const view = FISCAL_VIEW[line.fiscalDocument];
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusPill tone={view.tone} icon={view.icon}>{t(`bookingWorkspace.payments.fiscal.${line.fiscalDocument}`)}</StatusPill>
      {line.fiscalDocument === 'Issued' && line.fiscalDocumentNumber && (
        <span className="text-xs text-muted-foreground">{t('bookingWorkspace.payments.fiscal.number', { number: line.fiscalDocumentNumber })}</span>
      )}
    </span>
  );
}

function Panel({ icon, title, action, flush = false, children }: { icon: LucideIcon; title: string; action?: ReactNode; flush?: boolean; children: ReactNode }) {
  return (
    <InfoCard divided icon={icon} title={title} titleAs="h3" aside={action} bodyClassName={flush ? 'p-0 sm:p-0' : undefined}>
      {children}
    </InfoCard>
  );
}

function Row({ label, value, strong, manual }: { label: string; value: string; strong?: boolean; manual?: string | false }) {
  return (
    <div className={cn('flex justify-between gap-3', manual && '-mx-2 rounded-md bg-warning-soft/50 px-2')} data-manual={manual ? '' : undefined}>
      <dt className={strong ? 'font-semibold' : undefined}>{label}{manual ? <span className="ms-2 text-xs font-medium text-warning-foreground">{manual}</span> : null}</dt>
      <dd className={strong ? 'font-semibold tabular-nums' : 'tabular-nums'}>{value}</dd>
    </div>
  );
}

/** Deposits and due dates are declared but switched off: when on, the section is shown closed, with no collection flow behind it yet. */
function ClosedSection({ title, state }: { title: string; state: string }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-5 py-4 text-sm">
      <h3 className="font-semibold">{title}</h3>
      <span className="text-muted-foreground">{state}</span>
    </section>
  );
}

function OwnerNetPanel({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const net = useBookingOwnerNet(bookingId);
  if (net.isLoading) return <Skeleton className="h-40 w-full" />;
  if (net.isError) return <ErrorState title={t('bookingWorkspace.ownerNet.loadError')} error={net.error} onRetry={() => void net.refetch()} />;
  if (!net.data) return null;
  return <OwnerNetCascade net={net.data} />;
}

export function OwnerNetCascade({ net }: { net: BookingOwnerNet }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, net.currency);
  const month = new Date(Date.UTC(net.period.year, net.period.month - 1, 1)).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <Panel
      icon={TrendingUp}
      title={t('bookingWorkspace.ownerNet.title')}
      action={<StatusPill tone={net.status === 'Final' ? 'success' : 'neutral'} icon={net.status === 'Final' ? CircleCheck : Clock}>{t(`bookingWorkspace.ownerNet.status.${net.status}`)}</StatusPill>}
    >
      <p className="mb-2 text-xs text-muted-foreground">{t('bookingWorkspace.ownerNet.period', { month })}</p>
      {net.owners.map((owner) => (
        <div key={owner.ownerId} className="mb-3 last:mb-0">
          <p className="text-sm font-medium">{t('bookingWorkspace.ownerNet.owner', { name: owner.ownerName, share: owner.sharePercent })}</p>
          <dl className="mt-1 space-y-1 text-sm">
            {owner.lines.map((line, index) => (
              <Row key={`${line.kind}-${index}`} strong={line.kind === 'Net' || line.subtotal} label={line.label} value={amount(line.amount)}
                manual={line.manual && t('bookingWorkspace.ownerNet.manual')} />
            ))}
          </dl>
          {owner.lines.some((line) => line.manual) && (owner.adjustments ?? []).length > 0 && <ManualCosts adjustments={owner.adjustments ?? []} currency={net.currency} />}
        </div>
      ))}
      {net.issues.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-warning-foreground">
          {net.issues.map((issue) => <li key={issue}>{t(OWNER_ISSUES.includes(issue) ? `bookingWorkspace.ownerNet.issues.${issue}` : 'bookingWorkspace.ownerNet.issues.other')}</li>)}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{t(`bookingWorkspace.ownerNet.explain.${net.status}`)}</p>
    </Panel>
  );
}

// A cost charged by hand is signed with its author and date, as the reporting to the owner asks: the owner can be told who changed what.
function ManualCosts({ adjustments, currency }: { adjustments: OwnerNetAdjustment[]; currency: string }) {
  const { t } = useTranslation();
  return (
    <ul className="mt-2 space-y-1 border-s-2 border-warning-foreground/40 ps-3 text-xs" aria-label={t('bookingWorkspace.ownerNet.manualList')} data-testid="owner-net-adjustments">
      {adjustments.filter((adjustment) => adjustment.status !== 'Cancelled').map((adjustment) => (
        <li key={adjustment.chargeId} className="flex justify-between gap-3">
          <span className="min-w-0">
            <span className="block">{adjustment.description}</span>
            <span className="block text-muted-foreground">
              {adjustment.authorName
                ? t('bookingWorkspace.ownerNet.manualBy', { name: adjustment.authorName, date: formatDate(adjustment.editedAt) })
                : t('bookingWorkspace.ownerNet.manualOn', { date: formatDate(adjustment.editedAt) })}
              {adjustment.counted ? '' : ` · ${t('bookingWorkspace.ownerNet.pending')}`}
            </span>
          </span>
          <span className="shrink-0 tabular-nums">{formatCurrency(-Math.abs(adjustment.amount), currency)}</span>
        </li>
      ))}
    </ul>
  );
}

const OWNER_ISSUES = ['owner_mandate_missing', 'ownership_missing', 'channel_commission_missing'];

export function PaymentLinkPanel({ booking, money }: { booking: Booking; money: BookingMoney }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const directBooking = useCommercialModule('direct-booking');
  const seePlan = useSeePlanPath();
  const link = useBookingPaymentLink(booking.id);
  const [amountText, setAmountText] = useState(money.toCollectFromGuest > 0 ? money.toCollectFromGuest.toFixed(2) : '');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const channelBooking = Boolean(booking.changeOptions?.channel) || money.collector === 'Channel';
  if (!hasPermission('short-rent', 'payment.write') || channelBooking || booking.status === 'Cancelled' || money.toCollectFromGuest <= 0) return null;

  if (!directBooking) {
    return (
      <Panel icon={Link2} title={t('bookingWorkspace.paymentLink.title')} action={<StatusPill tone="neutral" icon={Lock}>{t('settingsCenter.notIncluded.badge')}</StatusPill>}>
        <p className="text-sm text-muted-foreground">{t('bookingWorkspace.paymentLink.notIncluded')}</p>
        <Link className="mt-2 inline-block text-sm font-medium text-primary-text underline-offset-4 hover:underline" to={seePlan}>
          {t('settingsCenter.notIncluded.seePlan')}
        </Link>
      </Panel>
    );
  }

  const parsed = Number(amountText.replace(',', '.'));
  const invalid = amountText !== '' && (!(parsed > 0) || parsed > money.toCollectFromGuest);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    setError(null);
    try {
      const result = await link.mutateAsync({ amount: amountText === '' ? null : parsed, description: description.trim() || null });
      setUrl(result.paymentLinkUrl);
      toast.success(result.emailSent ? t('bookingWorkspace.paymentLink.sent') : t('bookingWorkspace.paymentLink.created'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      setError(t(code === 'payment_link_amount_invalid' ? 'bookingWorkspace.paymentLink.errors.amount' : code === 'payment_link_unavailable' ? 'bookingWorkspace.paymentLink.errors.unavailable' : 'bookingWorkspace.paymentLink.errors.generic'));
    }
  };

  return (
    <Panel icon={Link2} title={t('bookingWorkspace.paymentLink.title')}>
      <form onSubmit={submit} className="space-y-3" data-testid="booking-payment-link">
        <p className="text-sm text-muted-foreground">{t('bookingWorkspace.paymentLink.help')}</p>
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field label={t('bookingWorkspace.paymentLink.amount')} error={invalid ? t('bookingWorkspace.paymentLink.errors.amountMax', { max: formatCurrency(money.toCollectFromGuest, money.currency) }) : undefined}>
            <Input inputMode="decimal" value={amountText} onChange={(event) => setAmountText(event.target.value)} />
          </Field>
          <Field label={t('bookingWorkspace.paymentLink.description')} optional>
            <Input value={description} maxLength={120} onChange={(event) => setDescription(event.target.value)} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={link.isPending || invalid}>{t('bookingWorkspace.paymentLink.create')}</Button>
        {url && (
          <p className="flex flex-wrap items-center gap-2 break-all text-sm">
            <span className="font-mono">{url}</span>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t('bookingWorkspace.paymentLink.copy')}
              onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success(t('bookingWorkspace.paymentLink.copied')), () => toast.error(t('bookingWorkspace.copyFailed')))}>
              <Copy aria-hidden="true" className="size-3.5" />
            </Button>
          </p>
        )}
      </form>
    </Panel>
  );
}
