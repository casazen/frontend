import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Clock, Pencil, TrendingUp } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Skeleton } from '@/components/ui/skeleton';
import { getManifestEntry, isEntryFeatureEnabled } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { useBookingOwnerNet } from '@/queries/use-booking-workspace';
import { useCurrentUser } from '@/queries/use-users';
import type { Booking } from '@/types';
import type { BookingOwnerNet, OwnerNetAdjustment, OwnerNetCost, OwnerNetLine } from '@/types/booking-workspace.types';
import { BODY_ROW, DETAIL, FOOT_ROW, HEAD_ROW, PaymentPanel, TD, TH } from './payment-panel';

type Owner = BookingOwnerNet['owners'][number];

export function OwnerNetPanel({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const net = useBookingOwnerNet(booking.id);
  const agency = useCurrentUser().org?.name;
  if (net.isLoading) return <Skeleton className="h-40 w-full" />;
  if (net.isError) return <ErrorState title={t('bookingWorkspace.ownerNet.loadError')} error={net.error} onRetry={() => void net.refetch()} />;
  if (!net.data) return null;
  return <OwnerNetCascade net={net.data} agency={agency} property={{ name: booking.propertyName, code: booking.propertyShortCode }} />;
}

function useStatementPath(net: BookingOwnerNet): string | null {
  const { contexts } = useWorkspace();
  const { flags } = useFeatureFlags();
  if (!hasAccountBillingPage(contexts ?? [])) return null;
  const month = `${net.period.year}-${String(net.period.month).padStart(2, '0')}`;
  const statement = getManifestEntry('/app/account/owner-close/statement');
  if (statement && isEntryFeatureEnabled(statement, flags))
    return `${statement.path}?${new URLSearchParams({ period: month, ...(net.owners.length === 1 ? { owner: net.owners[0].ownerId } : {}) })}`;
  const list = getManifestEntry('/app/account/statements');
  return list && isEntryFeatureEnabled(list, flags) ? list.path : null;
}

interface CascadeProps {
  net: BookingOwnerNet;
  /** The name of the organization: the commission says whose it is. */
  agency?: string | null;
  property?: { name?: string | null; code?: string | null };
}

export function OwnerNetCascade({ net, agency, property }: CascadeProps) {
  const { t, i18n } = useTranslation();
  const statement = useStatementPath(net);
  const month = new Date(Date.UTC(net.period.year, net.period.month - 1, 1)).toLocaleDateString(i18n.language, { month: 'long', timeZone: 'UTC' });
  const status = net.status === 'Final' ? 'success' : 'warning';
  const statusPill = <StatusPill tone={status} icon={net.status === 'Final' ? CircleCheck : Clock}>{t(`bookingWorkspace.ownerNet.status.${net.status}`)}</StatusPill>;
  const period = t('bookingWorkspace.ownerNet.period', { month });
  return (
    <PaymentPanel flush icon={TrendingUp} title={t('bookingWorkspace.ownerNet.title')} action={<>
      {statusPill}
      {statement
        ? <Link to={statement} className="text-[0.8125rem] font-semibold text-primary-text underline underline-offset-2 hover:no-underline">{period}</Link>
        : <span className="text-[0.8125rem] text-muted-foreground">{period}</span>}
    </>}>
      {net.owners.map((owner) => <OwnerTable key={owner.ownerId} owner={owner} currency={net.currency} status={statusPill} agency={agency} statement={statement} property={property} />)}
      <div className="space-y-1 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        {net.issues.length > 0 && (
          <ul className="space-y-1 text-warning-foreground">
            {net.issues.map((issue) => <li key={issue}>{t(OWNER_ISSUES.includes(issue) ? `bookingWorkspace.ownerNet.issues.${issue}` : 'bookingWorkspace.ownerNet.issues.other')}</li>)}
          </ul>
        )}
        <p>{t(`bookingWorkspace.ownerNet.explain.${net.status}`)}</p>
      </div>
    </PaymentPanel>
  );
}

interface OwnerTableProps extends Pick<CascadeProps, 'agency' | 'property'> {
  owner: Owner;
  currency: string;
  status: ReactNode;
  statement: string | null;
}

function OwnerTable({ owner, currency, status, agency, statement, property }: OwnerTableProps) {
  const { t, i18n } = useTranslation();
  const amount = (value: number) => formatCurrency(value, currency).replace(/^-/, '−');
  const percent = (value: number) => value.toLocaleString(i18n.language, { maximumFractionDigits: 2 });
  const rule = owner.agencyRule && t(`bookingWorkspace.ownerNet.rule.${owner.agencyRule.netOfChannel ? 'net' : 'gross'}`, { percent: percent(owner.agencyRule.percent) });
  const unit = property?.name ? `${property.name}${property.code ? ` [${property.code}]` : ''}` : null;
  const heading = [
    t('bookingWorkspace.ownerNet.ownerName', { name: owner.ownerName }),
    owner.sharePercent < 100 ? t('bookingWorkspace.ownerNet.share', { share: percent(owner.sharePercent) }) : null,
    rule,
    unit,
  ].filter(Boolean).join(' · ');
  const label = (line: OwnerNetLine) => {
    const name = t(`bookingWorkspace.ownerNet.line.${line.kind}`);
    if (line.kind === 'AgencyCommission') {
      const whose = agency ? t('bookingWorkspace.ownerNet.agencyCommission', { agency }) : name;
      return owner.agencyRule ? `− ${whose} (${percent(owner.agencyRule.percent)}%)` : `− ${whose}`;
    }
    if (line.kind === 'Base') return `= ${name}`;
    return line.amount < 0 ? `− ${name}` : name;
  };
  const costName = ({ kind, description }: OwnerNetCost) =>
    kind === 'Other' ? description?.trim() || t('bookingWorkspace.ownerNet.cost.Other') : t(`bookingWorkspace.ownerNet.cost.${kind}`);
  const withholding = owner.withholding?.applies ? owner.withholding : null;
  const rate = typeof withholding?.ratePercent === 'number' ? `${percent(withholding.ratePercent)}%` : '';
  const withheld = withholding && !withholding.withheldByPortal && typeof withholding.amount === 'number' && typeof withholding.netAfter === 'number'
    ? { amount: withholding.amount, base: withholding.baseAmount, netAfter: withholding.netAfter } : null;
  const beforeWithholding = withholding !== null && !withholding.withheldByPortal && withheld === null;
  const shown = (owner.adjustments ?? []).filter((adjustment) => adjustment.status !== 'Cancelled');

  return (
    <div className="border-b border-[var(--stone-200)] last-of-type:border-b-0">
      <p className="px-4 pb-1.5 pt-3 text-[0.8125rem] text-muted-foreground sm:px-5">{heading}</p>
      <table className="w-full text-sm" aria-label={heading}>
        <thead className="max-md:sr-only">
          <tr className={HEAD_ROW}>
            <th scope="col" className={TH}>{t('bookingWorkspace.ownerNet.step')}</th>
            <th scope="col" className={cn(TH, 'text-right')}>{t('bookingWorkspace.payments.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {owner.lines.filter((line) => line.kind !== 'Net').map((line, index) => {
            const costs = line.kind === 'Costs' && line.manual ? shown : [];
            const named = line.kind === 'Costs' ? owner.costs ?? [] : [];
            const byHand = costs.filter((adjustment) => adjustment.counted).reduce((sum, adjustment) => sum + Math.abs(adjustment.amount), 0);
            const rest = Math.round((-line.amount - byHand + named.reduce((sum, cost) => sum + cost.amount, 0)) * 100) / 100;
            const itemised = costs.length + named.length > 0 && rest >= 0;
            return (
              <Fragment key={`${line.kind}-${index}`}>
                {itemised && named.map((cost) => (
                  <tr key={`${cost.kind}-${cost.description ?? ''}`} className={BODY_ROW} data-testid="owner-net-cost">
                    <th scope="row" className={cn(TD, 'text-left font-normal')}>{cost.amount < 0 ? '− ' : ''}{costName(cost)}</th>
                    <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>{amount(cost.amount)}</td>
                  </tr>
                ))}
                {(!itemised || rest > 0) && (
                  <tr className={BODY_ROW}>
                    <th scope="row" className={cn(TD, 'text-left', line.subtotal ? 'font-semibold' : 'font-normal')}>{label(line)}</th>
                    <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums', line.subtotal && 'font-semibold')}>{amount(itemised ? -rest : line.amount)}</td>
                  </tr>
                )}
                {itemised && costs.map((adjustment) => <ManualCost key={adjustment.chargeId} adjustment={adjustment} amount={amount} />)}
              </Fragment>
            );
          })}
          {withheld && (
            <>
              <tr className={BODY_ROW}>
                <th scope="row" className={cn(TD, 'text-left font-semibold')}>{t('bookingWorkspace.ownerNet.beforeWithholding')}</th>
                <td className={cn(TD, 'whitespace-nowrap text-right font-semibold tabular-nums')}>{amount(owner.net)}</td>
              </tr>
              <tr className={BODY_ROW} data-testid="owner-net-withholding">
                <th scope="row" className={cn(TD, 'text-left font-normal')}>
                  − {typeof withheld.base === 'number'
                    ? t('bookingWorkspace.ownerNet.withholdingOn', { rate, base: amount(withheld.base) })
                    : t('bookingWorkspace.ownerNet.withholding', { rate })}
                  <span className={DETAIL}>{t('bookingWorkspace.ownerNet.withholdingSource', { name: owner.ownerName })}</span>
                </th>
                <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>{amount(-withheld.amount)}</td>
              </tr>
            </>
          )}
          {withholding && !withheld && (
            <tr className={BODY_ROW} data-testid="owner-net-withholding">
              <td colSpan={2} className={cn(TD, 'text-[0.8125rem] text-muted-foreground')}>
                {withholding.withheldByPortal
                  ? t('bookingWorkspace.ownerNet.withheldByPortal', { rate })
                  : <>
                      {t('bookingWorkspace.ownerNet.toWithhold', { rate })}{' '}
                      {statement
                        ? <Link to={statement} className="font-semibold text-primary-text underline underline-offset-2 hover:no-underline">{t('bookingWorkspace.ownerNet.seeStatement')}</Link>
                        : t('bookingWorkspace.ownerNet.inStatement')}
                    </>}
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className={FOOT_ROW}>
            <th scope="row" className={cn(TD, 'py-3 text-left font-semibold')}><span className="inline-flex flex-wrap items-center gap-2">{t(beforeWithholding ? 'bookingWorkspace.ownerNet.grossOfWithholding' : 'bookingWorkspace.ownerNet.line.Net')}{status}</span></th>
            <td className={cn(TD, 'whitespace-nowrap py-3 text-right text-base font-bold tabular-nums')} data-testid="owner-net-total">{amount(withheld ? withheld.netAfter : owner.net)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// A cost charged by hand is signed with its author and date, as the reporting to the owner asks: the owner can be told who changed what.
function ManualCost({ adjustment, amount }: { adjustment: OwnerNetAdjustment; amount: (value: number) => string }) {
  const { t } = useTranslation();
  const date = formatDate(adjustment.editedAt, 'dd/MM');
  return (
    <tr className={cn(BODY_ROW, 'bg-warning-soft/60')} data-testid="owner-net-adjustment" data-manual="">
      <th scope="row" className={cn(TD, 'text-left font-normal')}>
        <span className="block">− {adjustment.description}</span>
        <StatusPill tone="warning" icon={Pencil} className="mt-1">
          {adjustment.authorName ? t('bookingWorkspace.ownerNet.manualBy', { name: adjustment.authorName, date }) : t('bookingWorkspace.ownerNet.manualOn', { date })}
        </StatusPill>
        {!adjustment.counted && <span className={cn(DETAIL, 'mt-1')}>{t('bookingWorkspace.ownerNet.pending')}</span>}
      </th>
      <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>{amount(-Math.abs(adjustment.amount))}</td>
    </tr>
  );
}

const OWNER_ISSUES = ['owner_mandate_missing', 'ownership_missing', 'channel_commission_missing'];
