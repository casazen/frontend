import { useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/shared/status/status-pill';
import { selectClassName } from '@/features/checkin/components/stay-guest-fields';
import { propertyEditPath } from '@/features/properties/properties-paths';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import {
  useRecordTouristTaxPaidAtProperty,
  useSetTouristTaxCollector,
  useSetTouristTaxExemptions,
  useStayTouristTax,
} from '@/queries/use-checkin-wizard';
import type { CheckInWizardState, StayTouristTax, StayTouristTaxGuest, SwissStayTouristTax, TouristTaxCollector } from '@/types/checkin-wizard.types';
import { formatTaxMoney } from '../../lib/tourist-tax-model';
import { exemptionOf, taxBreakdownOf, taxCurrencyOf, taxOutlook, type CheckInWizardValues } from '../lib/checkin-wizard-model';
import { GuestInitials } from './guest-initials';
import { TaxCollection } from './tax-collection';
import { TaxRateSubstep } from './tax-rate-substep';

const EXEMPTION_LABEL_KEYS: Readonly<Record<string, string>> = {
  resident: 'touristTax.exemption.resident',
  health_care: 'touristTax.exemption.health_care',
  disability_companion: 'touristTax.exemption.disability_companion',
  public_service: 'touristTax.exemption.public_service',
  host_family: 'touristTax.exemption.host_family',
  other: 'touristTax.exemption.other',
};

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

const COLLECTORS = ['Channel', 'Host'] as const satisfies readonly TouristTaxCollector[];

/** The label of an exemption reason: the plain words of the code the API knows, otherwise the code itself. */
function exemptionLabel(code: string, labelKey: string | undefined, t: TranslateFn): string {
  const key = EXEMPTION_LABEL_KEYS[code];
  if (key) return t(key);
  return labelKey && labelKey !== code ? t(labelKey) : code;
}

interface TaxGuestRowProps {
  index: number;
  guest: StayTouristTaxGuest;
  name: string;
  tax: StayTouristTax;
  code: string;
  money: (amount: number) => string;
  busy: boolean;
  phone: boolean;
  onChange: (code: string) => void;
}

function TaxGuestRow({ index, guest, name, tax, code, money, busy, phone, onChange }: TaxGuestRowProps) {
  const { t } = useTranslation();
  const selectId = `tax-exemption-${index}`;
  const byAge = guest.exemptionKind === 'Age';
  // An exemption whose reason this person may not read: it is there, and it is not shown (art. 9 GDPR).
  const hidden = guest.exemptionKind === 'Host' && !guest.exemptionCode;
  const reasons = tax.reasons;
  const knownCode = code === '' || reasons.some((reason) => reason.code === code);

  const amount = guest.amount === null ? t('checkin.wizard.tax.noAmount') : money(guest.amount);
  const exemption = byAge ? (
    <span data-testid={`tax-guest-${index}-age`}><StatusPill>{t('checkin.wizard.tax.exemptByAge')}</StatusPill></span>
  ) : hidden ? (
    <span className="text-[13px]" data-testid={`tax-guest-${index}-hidden`}>{t('checkin.wizard.tax.exemptHidden')}</span>
  ) : reasons.length === 0 ? null : (
    <select
      id={selectId}
      aria-label={t('checkin.wizard.tax.exemptionOf', { name })}
      className={cn(selectClassName, 'h-9 w-auto max-w-full max-md:h-11 max-md:w-full')}
      value={code}
      disabled={busy}
      onChange={(event) => onChange(event.target.value)}
      data-testid={selectId}
    >
      <option value="">{t('checkin.wizard.tax.noExemption')}</option>
      {!knownCode && <option value={code}>{exemptionLabel(code, undefined, t)}</option>}
      {reasons.map((reason) => (
        <option key={reason.code} value={reason.code}>
          {exemptionLabel(reason.code, reason.labelKey, t)}
        </option>
      ))}
    </select>
  );

  if (phone) {
    return (
      <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 text-sm" data-testid={`tax-guest-${index}`}>
        <GuestInitials name={name} />
        <span className="min-w-0">
          <span className="block font-semibold wrap-break-word">{name}</span>
          <span className="block text-xs text-muted-foreground">{t('checkin.wizard.tax.nights', { nights: guest.nights, taxable: guest.taxableNights })}</span>
        </span>
        <span className="tabular-nums" data-testid={`tax-guest-${index}-amount`}>{amount}</span>
        {exemption && <div className="col-span-full">{exemption}</div>}
      </li>
    );
  }
  return (
    <tr className="border-b border-muted" data-testid={`tax-guest-${index}`}>
      <th scope="row" className="px-3 py-2.5 text-left font-semibold wrap-break-word">{name}</th>
      <td className="px-3 py-2">{exemption}</td>
      <td className="px-3 py-2.5 text-right tabular-nums" title={t('checkin.wizard.tax.nights', { nights: guest.nights, taxable: guest.taxableNights })}>{guest.taxableNights}</td>
      <td className="px-3 py-2.5 text-right tabular-nums" data-testid={`tax-guest-${index}-amount`}>{amount}</td>
    </tr>
  );
}

function SwissTaxGap({ swiss, propertyId }: { swiss: SwissStayTouristTax; propertyId: string }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canFix = swiss.gap === 'MunicipalityUnknown' && hasPermission('short-rent', 'property.write');

  return (
    <Alert
      variant="warning"
      title={t('checkin.wizard.tax.swiss.gapTitle')}
      data-testid="checkin-wizard-tax-swiss-gap"
      data-gap={swiss.gap}
      action={
        canFix ? (
          <Button asChild size="sm" variant="outline">
            <Link to={propertyEditPath(propertyId)} data-testid="checkin-wizard-tax-swiss-property">
              {t('checkin.wizard.tax.swiss.openProperty')}
            </Link>
          </Button>
        ) : undefined
      }
    >
      {t(`checkin.wizard.tax.swiss.gap.${swiss.gap}`, { canton: swiss.canton ?? '' })}
    </Alert>
  );
}

interface TaxStepProps {
  bookingId: string;
  form: UseFormReturn<CheckInWizardValues>;
  state: CheckInWizardState;
}

/**
 * The tourist tax step (NF-46, ADR-037): per guest the nights, the taxable nights, the exemption and the amount, then the breakdown of the
 * stay. A minor exempt by age is shown as automatic; the host chooses any other exemption from a list in plain words. When the channel
 * collected the tax the step says so and shows the amounts; when nobody knows who collected it, it asks; when no rate is known it never
 * shows a zero and offers "Enter your municipality tax", which returns to this same step. While the server sends the collection of the tax
 * (E25/F01/US02/T01: the flag of the online payment is on) the step ends with its state, «Da incassare», «Pagata online il …» or «Incassata dal
 * portale», and «Segna come pagata in struttura» (`TaxCollection`); with the flag off it is the step it always was.
 */
export function TaxStep({ bookingId, form, state }: TaxStepProps) {
  const { t, i18n } = useTranslation();
  const taxQuery = useStayTouristTax(bookingId);
  const setExemptions = useSetTouristTaxExemptions(bookingId);
  const setCollector = useSetTouristTaxCollector(bookingId);
  const recordPaidAtProperty = useRecordTouristTaxPaidAtProperty(bookingId);
  const guests = useWatch({ control: form.control, name: 'guests' });
  const phone = useMediaQuery(PHONE_QUERY);
  const [rateOpen, setRateOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'it-IT';
  const money = (amount: number) => formatTaxMoney(amount, taxCurrencyOf(taxQuery.data), locale);
  const { propertyId } = state.booking;

  if (taxQuery.isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" data-testid="checkin-wizard-tax-loading">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('checkin.wizard.loading')}
      </p>
    );
  }
  if (taxQuery.isError || !taxQuery.data) {
    return (
      <div className="space-y-2" data-testid="checkin-wizard-tax-error">
        <p role="alert" className="text-sm text-destructive">
          {getProblemMessage(taxQuery.error, t) ?? t('checkin.wizard.tax.loadFailed')}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void taxQuery.refetch()}>
          {t('checkin.wizard.retry')}
        </Button>
      </div>
    );
  }

  const tax = taxQuery.data;
  const swiss = tax.switzerland ?? null;
  const outlook = taxOutlook(tax);
  const busy = setExemptions.isPending || setCollector.isPending || recordPaidAtProperty.isPending;

  const chooseExemption = (index: number, code: string) => {
    const path = `guests.${index}.taxExemptionCode` as const;
    const previous = form.getValues(path);
    form.setValue(path, code, { shouldDirty: false });
    setProblem(null);
    setExemptions.mutate(exemptionOf(index, code), {
      onError: (error) => {
        form.setValue(path, previous, { shouldDirty: false });
        setProblem(getProblemMessage(error, t) ?? t('checkin.wizard.tax.exemptionFailed'));
      },
    });
  };

  const chooseCollector = (collector: TouristTaxCollector) => {
    setProblem(null);
    setCollector.mutate(collector, {
      onError: (error) => setProblem(getProblemMessage(error, t) ?? t('checkin.wizard.tax.collectorFailed')),
    });
  };

  const recordPaid = () => {
    setProblem(null);
    recordPaidAtProperty.mutate(undefined, {
      onError: (error) => setProblem(getProblemMessage(error, t) ?? t('checkin.wizard.tax.collection.markPaidFailed')),
    });
  };

  const nameOf = (position: number) => {
    const guest = guests[position];
    return `${guest?.firstName ?? ''} ${guest?.lastName ?? ''}`.trim() || t('checkin.guestHeading', { index: position + 1 });
  };

  const rateSource = t(`checkin.wizard.tax.rateSource.${tax.rateSource}`, { canton: swiss?.canton ?? '' });
  const showAmounts = outlook === 'toCollect' || outlook === 'collectedByChannel' || outlook === 'collectorNeeded';
  const breakdown = showAmounts ? taxBreakdownOf(tax) : null;
  const canChooseCollector = tax.collectorNeeded || tax.collectorSource === 'HostDeclared';

  const rows = tax.guests.map((guest) => (
    <TaxGuestRow
      key={guest.position}
      index={guest.position}
      guest={guest}
      name={nameOf(guest.position)}
      tax={tax}
      code={guests[guest.position]?.taxExemptionCode ?? ''}
      money={money}
      busy={busy}
      phone={phone}
      onChange={(code) => chooseExemption(guest.position, code)}
    />
  ));

  return (
    <div className="space-y-4" data-testid="checkin-wizard-tax">

      {outlook === 'missingRate' && swiss && <SwissTaxGap swiss={swiss} propertyId={propertyId} />}

      {outlook === 'missingRate' && !swiss && (
        <Alert
          variant="warning"
          title={t('checkin.wizard.tax.missingRateTitle')}
          data-testid="checkin-wizard-tax-missing-rate"
          action={
            !rateOpen ? (
              <Button type="button" size="sm" onClick={() => setRateOpen(true)} data-testid="checkin-wizard-tax-enter-rate">
                {t('checkin.wizard.tax.enterRate')}
              </Button>
            ) : undefined
          }
        >
          {t('checkin.wizard.tax.missingRateText')}
        </Alert>
      )}

      {outlook === 'notCalculable' && (
        <Alert variant="info" title={t('checkin.wizard.tax.notCalculableTitle')} data-testid="checkin-wizard-tax-not-calculable">
          {swiss ? t('checkin.wizard.tax.swiss.notCalculable', { canton: swiss.canton ?? '' }) : t(`checkin.wizard.tax.notCalculable.${tax.status}`)}
        </Alert>
      )}

      {rateOpen && (
        <TaxRateSubstep bookingId={bookingId} propertyId={propertyId} checkIn={state.booking.checkIn} onClose={() => setRateOpen(false)} />
      )}

      {outlook === 'collectedByChannel' && breakdown && (
        <Alert variant="success" title={t('checkin.wizard.tax.channelCollectedTitle')} data-testid="checkin-wizard-tax-channel">
          {t(swiss ? 'checkin.wizard.tax.swiss.channelCollectedText' : 'checkin.wizard.tax.channelCollectedText', {
            total: breakdown.total === null ? '' : money(breakdown.total),
          })}
        </Alert>
      )}

      {showAmounts && (phone ? (
        <ul className="divide-y divide-border rounded-lg border bg-card" data-testid="checkin-wizard-tax-guests">{rows}</ul>
      ) : (
        <table className="w-full text-sm" data-testid="checkin-wizard-tax-guests">
          <thead>
            <tr className="border-b bg-muted text-left text-xs">
              <th scope="col" className="px-3 py-2.5 font-semibold">{t('checkin.wizard.tax.column.guest')}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{t('checkin.wizard.tax.exemptionLabel')}</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">{t('checkin.wizard.tax.column.nights')}</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">{t('checkin.wizard.tax.column.amount')}</th>
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      ))}

      {breakdown && (
        <section aria-label={t('checkin.wizard.tax.breakdownTitle')} className="space-y-2" data-testid="checkin-wizard-tax-breakdown">
          <p className="flex items-baseline justify-between gap-4 border-t border-(--stone-400) px-3 pt-3 text-sm font-bold">
            <span>
              {breakdown.perPersonPerNight === null
                ? t('checkin.wizard.tax.breakdown.total')
                : t('checkin.wizard.tax.totalPerNight', { amount: money(breakdown.perPersonPerNight) })}
            </span>
            <span className="tabular-nums">{breakdown.total === null ? t('checkin.wizard.tax.noAmount') : money(breakdown.total)}</span>
          </p>
          <details className="px-3 text-sm">
            <summary className="min-h-8 cursor-pointer text-[13px] font-medium text-muted-foreground pointer-coarse:min-h-11">{t('checkin.wizard.tax.breakdownTitle')}</summary>
          <dl className="divide-y rounded-md border text-sm">
            <BreakdownRow label={t('checkin.wizard.tax.breakdown.nights')} value={String(breakdown.nights)} />
            <BreakdownRow label={t('checkin.wizard.tax.breakdown.guests')} value={String(breakdown.guests)} />
            <BreakdownRow label={t('checkin.wizard.tax.breakdown.exempt')} value={String(breakdown.exemptGuests)} />
            <BreakdownRow
              label={t('checkin.wizard.tax.breakdown.rate')}
              value={
                breakdown.perPersonPerNight === null
                  ? t('checkin.wizard.tax.breakdown.rateFrom', { source: rateSource })
                  : t('checkin.wizard.tax.breakdown.ratePerNight', { amount: money(breakdown.perPersonPerNight), source: rateSource })
              }
            />
            {!swiss && (
              <BreakdownRow
                label={t('checkin.wizard.tax.breakdown.cap')}
                value={
                  breakdown.capApplied
                    ? t('checkin.wizard.tax.breakdown.capApplied', { taxable: breakdown.taxableNights, nights: breakdown.nights })
                    : t('checkin.wizard.tax.breakdown.capNotApplied')
                }
              />
            )}
          </dl>
          </details>
          {tax.rateSource === 'HostDeclared' && !rateOpen && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setRateOpen(true)} data-testid="checkin-wizard-tax-edit-rate">
              {t('checkin.wizard.tax.editRate')}
            </Button>
          )}
        </section>
      )}

      {canChooseCollector && (
        <fieldset className="space-y-2" disabled={busy} data-testid="checkin-wizard-tax-collector">
          <legend className="pb-2 text-sm font-semibold">{t('checkin.wizard.tax.collectorQuestion')}</legend>
          {COLLECTORS.map((collector) => (
            <label key={collector} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-4 py-3 text-sm has-checked:border-(--ink-700) has-checked:bg-[var(--stone-50)] has-checked:ring-1 has-checked:ring-(--ink-700)">
              <input
                type="radio"
                name="tax-collector"
                className="mt-0.5 size-4 accent-(--ink-700)"
                checked={tax.collector === collector}
                onChange={() => chooseCollector(collector)}
                data-testid={`tax-collector-${collector}`}
              />
              <span className="min-w-0">
                <span className="block font-semibold">{collector === 'Channel' ? t('checkin.wizard.tax.collectorChannel') : t('checkin.wizard.tax.collectorHost')}</span>
                {collector === 'Channel' ? (
                  <span className="block text-[13px] text-muted-foreground">{t('checkin.wizard.tax.collectorChannelHint')}</span>
                ) : tax.total != null ? (
                  <span className="block text-[13px] text-muted-foreground">{t('checkin.wizard.tax.collectorHostHint', { amount: money(tax.total) })}</span>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {tax.collection && (
        <TaxCollection
          collection={tax.collection}
          busy={busy}
          recording={recordPaidAtProperty.isPending}
          onRecordPaidAtProperty={recordPaid}
          swiss={swiss !== null}
        />
      )}

      {problem && (
        <p role="alert" className="text-sm text-destructive" data-testid="checkin-wizard-tax-problem">
          {problem}
        </p>
      )}
    </div>
  );
}

function BreakdownRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
