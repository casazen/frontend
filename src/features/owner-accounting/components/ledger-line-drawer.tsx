import { Link } from 'react-router-dom';
import { useWorkspace } from '@/hooks/use-workspace';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { OwnerLedgerEntry } from '@/types';
import { attachmentUrlOf, isInformational, paymentPathOf, shortId, shownAmount, sourceLinkLabelOf, sourcePathOf, stepsOf } from '../owner-accounting-model';
import { useOwnerFormat } from '../use-owner-format';
import { DescriptionItem } from '@/components/shared/description-item';

interface LedgerLineDrawerProps {
  entry: OwnerLedgerEntry | null;
  onClose: () => void;
  propertyName?: string;
}

export function LedgerLineDrawer({ entry, onClose, propertyName }: LedgerLineDrawerProps) {
  const { t } = useTranslation();
  const { money, date, dateTime, percent } = useOwnerFormat();

  return (
    <Sheet open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md" data-testid="ledger-line-drawer">
        {entry ? <LineBody entry={entry} propertyName={propertyName} money={money} date={date} dateTime={dateTime} percent={percent} t={t} /> : null}
      </SheetContent>
    </Sheet>
  );
}

interface LineBodyProps {
  entry: OwnerLedgerEntry;
  propertyName?: string;
  money: (amount: number, currency: string) => string;
  date: (day: string | null | undefined) => string;
  dateTime: (instant: string | null | undefined) => string;
  percent: (value: number) => string;
  t: ReturnType<typeof useTranslation>['t'];
}

function LineBody({ entry, propertyName, money, date, dateTime, percent, t }: LineBodyProps) {
  const steps = stepsOf(entry);
  const { hasPermission } = useWorkspace();
  const original = sourcePathOf(entry);
  const payment = hasPermission?.('short-rent', 'payment.read') ? paymentPathOf(entry) : null;
  const opensBooking = hasPermission?.('short-rent', 'booking.read') && original !== paymentPathOf(entry);
  const opensIntervention = entry.source === 'InterventionRequest' && hasPermission?.('short-rent', 'property.read');
  const sourceLink = entry.source === 'WireBatch' || opensIntervention || (entry.source !== 'InterventionRequest' && opensBooking) ? original : null;
  const attachmentUrl = attachmentUrlOf(entry.attachmentReference);
  const informational = isInformational(entry);
  const shown = (amount: number) => shownAmount(entry, amount);

  return (
    <div className="space-y-5 pb-6">
      <SheetHeader>
        <SheetTitle>{t(`ownerAccounting.line.type.${entry.type}`)}</SheetTitle>
        <SheetDescription>{t(`ownerAccounting.line.formula.${entry.type}`)}</SheetDescription>
      </SheetHeader>

      <div className="space-y-5 px-6">
        <p className="flex flex-wrap items-center gap-2">
          <span className={cn('text-2xl tabular-nums', informational ? 'font-normal text-foreground/70' : 'font-semibold')} data-testid="line-amount">
            {money(shown(entry.amount), entry.statementCurrency)}
          </span>
          {informational ? (
            <Badge variant="outline" data-testid="line-informational">
              {t('ownerAccounting.line.informational')}
            </Badge>
          ) : (
            <Badge variant={steps.credit ? 'success' : 'secondary'}>{steps.credit ? t('ownerAccounting.line.credit') : t('ownerAccounting.line.debit')}</Badge>
          )}
          {steps.isReversal ? <Badge variant="outline">{t('ownerAccounting.line.reversal')}</Badge> : null}
        </p>

        <section aria-labelledby="line-steps-title" className="space-y-2">
          <h3 id="line-steps-title" className="text-sm font-semibold">
            {t('ownerAccounting.line.steps.title')}
          </h3>
          <ol className="space-y-2 text-sm" data-testid="line-steps">
            <li className="flex justify-between gap-3">
              <span>{t('ownerAccounting.line.steps.source')}</span>
              <span className="tabular-nums">{money(shown(entry.sourceAmount), entry.originalCurrency)}</span>
            </li>
            <li className="flex justify-between gap-3">
              <span>{t('ownerAccounting.line.steps.share')}</span>
              <span className="tabular-nums">{percent(entry.sharePercent)}</span>
            </li>
            <li className="flex justify-between gap-3">
              <span>{informational ? t('ownerAccounting.line.steps.informationalOriginal') : t('ownerAccounting.line.steps.original')}</span>
              <span className="tabular-nums">{money(shown(entry.originalAmount), entry.originalCurrency)}</span>
            </li>
            <li className="flex justify-between gap-3">
              <span>{t('ownerAccounting.line.steps.fx')}</span>
              <span className="text-right tabular-nums" data-testid="line-fx">
                {steps.sameCurrency
                  ? t('ownerAccounting.line.steps.sameCurrency', { currency: entry.statementCurrency })
                  : t('ownerAccounting.line.steps.rate', { from: entry.originalCurrency, rate: entry.fxRate, to: entry.statementCurrency })}
              </span>
            </li>
            {!steps.sameCurrency && entry.fxSource ? (
              <li className="break-words text-foreground/70">{t('ownerAccounting.line.steps.fxSource', { source: entry.fxSource, date: date(entry.fxDate) })}</li>
            ) : null}
            <li className="flex justify-between gap-3 border-t border-border pt-2 font-medium">
              <span>{informational ? t('ownerAccounting.line.steps.informationalResult') : t('ownerAccounting.line.steps.result')}</span>
              <span className="tabular-nums">{money(shown(entry.amount), entry.statementCurrency)}</span>
            </li>
          </ol>
        </section>

        <section aria-labelledby="line-facts-title" className="space-y-2">
          <h3 id="line-facts-title" className="text-sm font-semibold">
            {t('ownerAccounting.line.facts.title')}
          </h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <DescriptionItem label={t('ownerAccounting.line.facts.service')} value={date(entry.serviceDate)} />
            <DescriptionItem label={t('ownerAccounting.line.facts.recognition')} value={date(entry.recognitionDate)} />
            {entry.paymentDate ? <DescriptionItem label={t('ownerAccounting.line.facts.payment')} value={date(entry.paymentDate)} /> : null}
            <DescriptionItem label={t('ownerAccounting.line.facts.source')} value={t(`ownerAccounting.line.source.${entry.source}`)} />
            {propertyName ? <DescriptionItem label={t('ownerAccounting.line.facts.property')} value={propertyName} /> : null}
            {entry.ruleVersion ? <DescriptionItem label={t('ownerAccounting.line.facts.rule')} value={entry.ruleVersion} /> : null}
            {entry.taxCode ? <DescriptionItem label={t('ownerAccounting.line.facts.taxCode')} value={entry.taxCode} /> : null}
            <DescriptionItem label={t('ownerAccounting.line.facts.posted')} value={dateTime(entry.postedAt)} />
          </dl>
          {entry.description ? <p className="break-words text-sm" data-testid="line-description">{entry.description}</p> : null}
          {entry.reversesEntryId ? <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.line.reverses', { id: shortId(entry.reversesEntryId) })}</p> : null}
          {entry.sourceDocumentId ? <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.line.document')}</p> : null}
        </section>

        {sourceLink || payment || entry.attachmentReference ? (
          <section aria-labelledby="line-open-title" className="space-y-2">
            <h3 id="line-open-title" className="text-sm font-semibold">
              {t('ownerAccounting.line.open.title')}
            </h3>
            <ul role="list" className="space-y-1 text-sm">
              {sourceLink ? (
                <li>
                  <Link to={sourceLink} className="font-medium text-primary underline underline-offset-4" data-testid="line-open-source">
                    {t(`ownerAccounting.line.open.${sourceLinkLabelOf(entry.source)}`)}
                  </Link>
                </li>
              ) : null}
              {payment ? (
                <li>
                  <Link to={payment} className="font-medium text-primary underline underline-offset-4" data-testid="line-open-payment">
                    {t('ownerAccounting.line.open.payment')}
                  </Link>
                </li>
              ) : null}
              {entry.attachmentReference ? (
                <li className="break-words">
                  {attachmentUrl ? (
                    <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4" data-testid="line-open-attachment">
                      {t('ownerAccounting.line.open.attachment')}
                    </a>
                  ) : (
                    <span>{t('ownerAccounting.line.open.attachmentText', { reference: entry.attachmentReference })}</span>
                  )}
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
