import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { availableForCheckout, type CommercialSelection } from './commercial-model';
import type { OnboardingConsentsPayload } from '@/types/onboarding.types';
import { ConsentsStep } from './components/consents-step';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { supportConfig } from '@/config/support.config';
import { quote, MAX_APARTMENTS } from '@/site/site-estimate';
import { benefits, EXTRA_HOME, MODULES, SITE_PLANS, formatEuro, type SitePlanId } from '@/site/site-pricing';

const AREAS = ['shortRent', 'longRent', 'bothAreas'];

function Quantity({ label, value, change, min = 0 }: {
  label: string; value: string; change: (value: string) => void; min?: number;
}) {
  return <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
    {label}
    <input className="min-h-11 w-28 rounded-lg border px-3 text-base" type="number" inputMode="numeric"
      required min={min} max={MAX_APARTMENTS} value={value} onChange={e => change(e.target.value)} />
  </label>;
}

export function BaseOffer({ plan, back, available, separateSdi, confirm, busy, error, attempt }: {
  plan: SitePlanId;
  back: () => void;
  available?: string[];
  separateSdi?: boolean;
  confirm: (selection: CommercialSelection, consents: OnboardingConsentsPayload) => void;
  busy: boolean;
  error: string | null;
  attempt: number;
}) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  const agency = plan === 'agency';
  const [units, setUnits] = useState(agency ? '10' : '1');
  const [name, setName] = useState('');
  const [area, setArea] = useState('shortRent');
  // Long rent is for internal use only: customers sign up for short rent and never choose the area.
  const longRentInternal = useFeatureFlags().flags.longRentInternal;
  const [ai, setAi] = useState(false);
  const [sdi, setSdi] = useState(false);
  const [vat, setVat] = useState('1');
  const [packs, setPacks] = useState('0');
  const [blocks, setBlocks] = useState('0');
  const [consenting, setConsenting] = useState(false);
  const [review, setReview] = useState(false);
  const [copied, setCopied] = useState(false);
  const price = (sdi && (!blocks || Number(vat) < 1)) || (ai && !packs) ? null :
    quote(plan, Number(units), ai, sdi ? Number(vat) : 0, ai ? Number(packs) : 0, sdi ? Number(blocks) : 0);
  const selection: CommercialSelection = {
    catalog: 4, profile: agency ? 'agency' : 'owner', planTier: agency ? 'Agency' : 'Starter',
    rooms: Number(units), ...(agency ? { agencyName: name.trim() } : {}),
    rentalArea: area === 'longRent' ? 'LongTerm' : area === 'bothAreas' ? 'Both' : 'ShortTerm',
    addons: [...(ai ? ['ai'] : []), ...(sdi ? ['sdi'] : [])],
    ...(sdi ? { vatCount: Number(vat) } : {}),
  };
  const topUps = (ai && Number(packs) > 0) || (sdi && Number(blocks) > 0);
  const canCheckout = availableForCheckout(selection, available) && !topUps;
  const title = t(`site.pricing.${plan}`);
  const rate = agency ? t('site.pricing.rateNote', { price: euro(SITE_PLANS[0].monthly) }) :
    t('site.pricing.hostRate', { first: euro(SITE_PLANS[1].monthly), extra: euro(EXTRA_HOME) });
  const lines = price ? [
    [title + ' · ' + t('site.pricing.units', { count: Number(units) }), euro(price.base)],
    ...(ai ? [[t('site.pricing.ai') + ' · ' + t('commercial.aiPacks') + ' × ' + packs, euro(price.ai)]] : []),
    ...(sdi ? [[t('commercial.sdiPreview') + ' · ' + t('commercial.vatCount') + ' × ' + vat + ' · ' + t('commercial.sdiPacks') + ' × ' + blocks, euro(price.sdi)]] : []),
    [t('commercial.total'), euro(price.total)],
  ] : [];
  const summary = [name, t(`commercial.${area}`), ...lines.map(row => row.join(' — ')), t('commercial.pendingList')].filter(Boolean).join('\n');
  return <main data-testid="base-offer" className="mx-auto max-w-5xl space-y-6 px-5 py-8">
    {!consenting && <Button variant="outline" onClick={() => { setCopied(false); if (review) setReview(false); else back(); }}>{t('commercial.back')}</Button>}
    <h1 className="text-3xl font-semibold">{title}</h1>
    <p>{rate}</p>
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {consenting && <section className="min-w-0 space-y-4">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <ConsentsStep key={attempt} onBack={() => setConsenting(false)} isLoading={busy}
          continueLabel={t('commercial.continuePayment')} onContinue={payload => confirm(selection, payload)} />
      </section>}
      {!review && !consenting && <section className="min-w-0 space-y-5 rounded-2xl border bg-card p-5">
        {agency && <label className="block text-sm font-medium">{t('commercial.agency.name')}
          <input required maxLength={200} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border px-3 text-base" value={name} onChange={e => setName(e.target.value)} />
        </label>}
        {!longRentInternal && <label className="block text-sm font-medium">{t('commercial.labels.area')}
          <select className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border px-3 text-base" value={area} onChange={e => setArea(e.target.value)}>
            {AREAS.map(key => <option key={key} value={key}>{t(`commercial.${key}`)}</option>)}
          </select>
        </label>}
        <Quantity label={t(agency ? 'site.calc.heading' : 'commercial.hostHomes')} min={1} value={units} change={setUnits} />
        <h2 className="font-semibold">{t('site.pricing.base')}</h2>
        {benefits(plan).map(key =>
          <p className="flex gap-2 text-sm" key={key}><Check size={16} className="shrink-0 text-emerald-700" />{t(`site.pricing.benefits.${key}`)}</p>)}
        <h2 className="font-semibold">{t('site.pricing.extras')}</h2>
        <label className="flex gap-3 text-sm"><input type="checkbox" checked={ai} onChange={e => setAi(e.target.checked)} />{t('site.pricing.ai')} · {euro(MODULES.ai.monthly)}</label>
        {ai && <Quantity label={t('commercial.aiPacks') + ' · ' + euro(MODULES.ai.refill)} value={packs} change={setPacks} />}
        {separateSdi && !sdi ? <p className="text-sm text-muted-foreground">{t('commercial.sdiByIssuer')}</p> :
          <label className="flex gap-3 text-sm"><input type="checkbox" checked={sdi} onChange={e => setSdi(e.target.checked)} />{t('site.pricing.sdi')} · {euro(MODULES.sdi.monthly)}</label>}
        {sdi && <>
          <Quantity label={t('commercial.vatCount')} min={1} value={vat} change={setVat} />
          <Quantity label={t('commercial.sdiPacks') + ' · ' + euro(MODULES.sdi.refill)} value={blocks} change={setBlocks} />
        </>}
      </section>}
      <aside className="min-w-0 space-y-5 rounded-2xl border bg-card p-6 shadow-sm lg:sticky lg:top-8">
        <h2 className="text-xl font-semibold">{t('commercial.orderSummary')}</h2>
        <p className="break-words">{name && name + ' · '}{t(`commercial.${area}`)}</p>
        <dl aria-live="polite">{lines.map(([label, amount]) => <div key={label} className="flex justify-between gap-3 border-b py-3 text-sm last:text-lg last:font-semibold">
          <dt>{label}</dt><dd className="shrink-0 max-w-[50%] wrap-anywhere">{amount}</dd>
        </div>)}</dl>
        {!price && <p role="alert">{t('commercial.invalidQuote')}</p>}
        <p className="text-sm">{t(canCheckout ? 'commercial.baseCheckout' : topUps && available?.length ? 'commercial.topUpsAfter' : 'commercial.pendingList')}</p>
        {canCheckout ? !consenting && <Button disabled={!price || (agency && !name.trim())} onClick={() => setConsenting(true)}>
          {t('commercial.continuePayment')}
        </Button> : review ? <>
          {supportConfig.email && <a className="block underline" href={`mailto:${supportConfig.email}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(summary)}`}>{t('commercial.send')}</a>}
          <textarea className="w-full rounded-lg border p-3 text-sm" aria-label={t('commercial.orderSummary')} readOnly rows={7} value={summary} onFocus={e => e.target.select()} />
          <Button className="h-auto min-h-11 max-w-full whitespace-normal" onClick={async () => { try { await navigator.clipboard.writeText(summary); setCopied(true); } catch { document.querySelector('textarea[readonly]')?.scrollIntoView(); } }}>{t(copied ? 'commercial.copied' : 'commercial.copy')}</Button>
        </> : <Button className="h-auto min-h-11 max-w-full whitespace-normal" disabled={!price || (agency && !name.trim())} onClick={() => setReview(true)}>{t('commercial.request')}</Button>}
      </aside>
    </div>
  </main>;
}
