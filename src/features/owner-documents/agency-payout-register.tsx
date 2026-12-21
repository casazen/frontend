import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, CalendarDays, Wallet } from 'lucide-react';
import { ownerSettlementApi } from '@/api/owner-settlement.api';
import { PlainSection } from '@/components/shared/calm';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { PayoutSlip } from '@/features/owner-accounting/components/payout-slip';
import { shortId, statementPath } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { useInvoiceMoney } from '@/features/owner-invoices/use-invoice-money';
import { useOwnerPayouts } from '@/queries/use-owner-accounting';
import { OwnerPdfPreview } from './pdf-preview';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

interface Props {
  ownerId?: string;
  period?: string;
  owners: readonly { id: string; firstName: string; lastName: string }[];
}

export function AgencyPayoutRegister({ ownerId, period, owners }: Props) {
  const { t, i18n } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const payouts = useOwnerPayouts(ownerId ?? null);
  const { date } = useOwnerFormat();
  const money = useInvoiceMoney();
  if (payouts.isError)
    return <OwnerAccountingError error={payouts.error} title={t('ownerDocumentDesk.slipsError')} onRetry={() => void payouts.refetch()} />;
  if (payouts.isPending) return <SkeletonCard lines={4} label={t('ownerDocumentDesk.loading')} />;
  const slips = payouts.data.filter((p) => p.status === 'Confirmed' && p.slipNumber != null && (!period || p.paidOn.slice(0, 7) === period));
  const names = new Map(owners.map((o) => [o.id, [o.firstName, o.lastName].join(' ').trim()]));
  if (!slips.length)
    return <EmptyState icon={Banknote} title={t('ownerDocumentDesk.noSlips')} description={t('ownerDocumentDesk.noSlipsHint')} />;
  return (
    <PlainSection title={t('ownerDocumentDesk.slips')} count={slips.length}>
      <ul className="divide-y rounded-2xl border bg-card px-4 sm:px-5">
        {slips.map((payout) => {
          const title = t('ownerSettlement.slip.number', { number: payout.slipNumber });
          return (
            <li key={payout.id} className="space-y-3 py-4" data-testid="agency-document-slip">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="cz-icon-tile shrink-0 bg-primary-soft text-primary-text">
                    <Banknote aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold">{title}</h3>
                    <p className="break-words text-sm text-muted-foreground">
                      {names.get(payout.ownerId) || t('ownerAccounting.owner.unnamed', { id: shortId(payout.ownerId) })}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                      <CalendarDays className="size-4" aria-hidden="true" />
                      {date(payout.paidOn)}
                    </p>
                  </div>
                </div>
                <div className="min-w-0 sm:text-right">
                  <p className="flex items-center gap-1 text-sm text-muted-foreground sm:justify-end">
                    <Wallet className="size-4" aria-hidden="true" />
                    {t('ownerDocumentDesk.netPaid')}
                  </p>
                  <p className="break-words text-xl font-semibold tracking-tight tabular-nums">{money(payout.netAmount, payout.currency)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <OwnerPdfPreview
                  title={title}
                  fileName={t('ownerSettlement.slip.fileName', { number: payout.slipNumber })}
                  read={async () => (await ownerSettlementApi.downloadPayoutSlip(payout.id, i18n.language)).blob}
                />
                <PayoutSlip payout={payout} showNumber={false} />
                <Button asChild size="sm" variant="ghost" className="min-h-11">
                  <Link to={pathOf(statementPath(payout.statementVersionId))}>{t('ownerInvoice.page.row.statement')}</Link>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </PlainSection>
  );
}
