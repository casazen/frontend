import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { formatStayDate } from '@/lib/stay-dates';
import { useCalendarChangePreview } from '@/queries/use-calendar-changes';
import type { AgentPriceProposal } from '@/types/agents.types';
import type { CalendarChangeRequest } from '@/types/calendar-changes.types';
import { euros } from '../agents-model';
import { BeforeAfter } from '../builder/builder-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { FactList } from '../components/agent-parts';
import { NothingHere, ResultLoading } from './result-parts';

interface PriceRow {
  key: string;
  dates: string;
  before: string;
  after: string;
  why?: string;
}

function HomePrices({ name, detail, rows, children }: { name: string; detail: string; rows: readonly PriceRow[]; children?: ReactNode }) {
  const side = (which: 'before' | 'after') => (
    <ul role="list" className="space-y-1">
      {rows.map((row) => (
        <li key={row.key} className="tabular-nums">
          <span className="text-[13px] text-(--stone-700)">{row.dates}</span> {row[which]}
          {which === 'after' && row.why ? <span className="block text-[13px] text-(--stone-700)">{row.why}</span> : null}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label={name} className="space-y-2">
      <h3 className="font-sans text-[15px] font-semibold tracking-normal wrap-anywhere">{name}</h3>
      <p className="text-sm text-(--stone-700)">{detail}</p>
      {rows.length > 0 ? <BeforeAfter before={side('before')} after={side('after')} /> : null}
      {children}
    </section>
  );
}

function usePriceTexts() {
  const { t, i18n } = useTranslation();
  const day = (date: string) => formatStayDate(date, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  return {
    t,
    dates: (from: string, to: string) => (from === to ? day(from) : `${day(from)} – ${day(to)}`),
    price: (amount: number, currency: string) => euros(amount, currency, i18n.language),
  };
}

/** Prices before and after, home by home, read from the calendar as it is now, with what each channel cannot take. */
export function PriceProposal({ request }: { request: CalendarChangeRequest }) {
  const { t, dates, price } = usePriceTexts();
  const preview = useCalendarChangePreview(request);
  if (preview.isPending) return <ResultLoading />;
  if (preview.isError) return <ErrorState title={t('agents.results.prices.loadError')} error={preview.error} onRetry={() => void preview.refetch()} testId="agent-price-error" />;
  const { properties, warnings, changedDays } = preview.data;
  if (changedDays === 0) return <NothingHere>{t('agents.results.prices.none')}</NothingHere>;
  return (
    <div className="space-y-5" data-testid="agent-price-proposal">
      {properties.filter((home) => home.changedDays > 0).map((home) => (
        <HomePrices
          key={home.propertyId}
          name={home.name}
          detail={[t('agents.results.prices.nights', { count: home.changedDays }), home.takenDays > 0 ? t('agents.results.prices.taken', { count: home.takenDays }) : null].filter(Boolean).join(' · ')}
          rows={home.samples.filter(({ before, after }) => before.priceCents !== after.priceCents).map(({ date, before, after }) => ({
            key: date, dates: dates(date, date), before: price(before.priceCents / 100, 'EUR'), after: price(after.priceCents / 100, 'EUR'),
          }))}
        >
          {warnings.filter(({ propertyId }) => propertyId === home.propertyId).map(({ code, message }) => (
            <p key={code} className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning-foreground"><TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{message}</p>
          ))}
        </HomePrices>
      ))}
      <p className="text-sm text-(--stone-700)">{t('agents.results.prices.nothingYet')}</p>
    </div>
  );
}

const SHOWN = 6;

/** Prices CasaZen worked out night by night: they are the ones of the question, so what is seen is what the yes writes. */
export function ComputedPrices({ houses }: { houses: AgentPriceProposal['houses'] }) {
  const { t } = usePriceTexts();
  const changing = houses.filter(({ changes }) => changes.length > 0);
  if (changing.length === 0) return <NothingHere>{t('agents.results.prices.none')}</NothingHere>;
  return (
    <div className="space-y-5" data-testid="agent-price-proposal">
      {changing.map((house) => <ComputedHome key={house.propertyId} house={house} />)}
      <p className="text-sm text-(--stone-700)">{t('agents.results.prices.nothingYet')}</p>
    </div>
  );
}

function ComputedHome({ house: { name, currency, channels, changes } }: { house: AgentPriceProposal['houses'][number] }) {
  const { t, dates, price } = usePriceTexts();
  const [all, setAll] = useState(false);
  const shown = all ? changes : changes.slice(0, SHOWN);
  const names = (receives: boolean) => channels.filter(({ receivesPrice }) => receivesPrice === receives).map((channel) => channel.name).join(', ');
  const facts = [
    { term: t('agents.results.prices.alone'), value: names(true) },
    { term: t('agents.results.prices.byHand'), value: names(false) },
  ].filter(({ value }) => value !== '');
  return (
    <HomePrices
      name={name}
      detail={t('agents.results.prices.nights', { count: changes.reduce((sum, { nights }) => sum + nights, 0) })}
      rows={shown.map(({ from, to, before, after, why }) => ({
        key: from, dates: dates(from, to), before: price(before, currency), after: price(after, currency), why: why === 'same' ? undefined : t(`agents.results.prices.why.${why}`),
      }))}
    >
      {changes.length > SHOWN ? (
        <button type="button" className={LINK_BUTTON} aria-expanded={all} onClick={() => setAll(!all)}>{t(all ? 'agents.results.prices.fewer' : 'agents.results.prices.all', { count: changes.length })}</button>
      ) : null}
      {facts.length > 0 ? <FactList className="pt-1" facts={facts} /> : null}
    </HomePrices>
  );
}
