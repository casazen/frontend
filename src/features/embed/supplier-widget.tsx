import { supplierParentOrigin } from './supplier-widget-validation';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { publicSupplierApi, type SupplierShowcaseDto } from '@/api/public-supplier.api';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { useBookingSlots } from '@/queries/use-public-supplier-booking';
import { useSeoMeta } from '@/lib/seo-meta';
import { buildBookingPath, buildInquiryPath } from '@/lib/supplier-site/booking-params';
import { isBookable } from '@/lib/supplier-site/booking-flow';
import { supplierSitePaths } from '@/lib/supplier-site/site-paths';
import { formatStayDate } from '@/lib/stay-dates';


export function SupplierWidget() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const [origin, setOrigin] = useState<string>();
  const [timeout, setTimeoutReached] = useState(false);
  useSeoMeta({ title: t('supplierChannels.open'), noindex: true, referrer: 'no-referrer' });
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const sender = supplierParentOrigin(event, window);
      if (sender) setOrigin(sender);
    };
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'casazen:supplier:ready' }, '*');
    const timer = window.setTimeout(() => setTimeoutReached(true), 5000);
    return () => { window.clearTimeout(timer); window.removeEventListener('message', receive); };
  }, []);
  const query = useQuery({
    queryKey: ['supplier-widget', slug, origin],
    enabled: !!origin && /^[a-z0-9-]+$/i.test(slug), retry: false, gcTime: 0, refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      if (!origin || !(await publicSupplierApi.authorizeWidget(slug, origin, signal)).allowed) return null;
      const profile = await publicSupplierApi.getShowcase(slug);
      return profile.bookingEnabled && !profile.paused ? profile : null;
    },
  });
  const href = supplierSitePaths.home(slug);
  return (
    <main className="mx-auto grid max-w-xl gap-4 rounded-2xl border bg-white p-4 text-slate-900 sm:p-6">
      {query.isSuccess && query.data ? <SupplierSelection slug={slug} profile={query.data} />
        : query.isPending && (origin || !timeout) ? <p role="status">{t('supplierShowcase.loading')}</p>
        : <p role="status">{t('supplierChannels.fallback')}</p>}
      <a className="justify-self-start py-2 text-sm underline" target="_blank" rel="noopener noreferrer" href={href}>{t('supplierChannels.open')}</a>
    </main>
  );
}

export function SupplierSelection({ slug, profile }: { slug: string; profile: SupplierShowcaseDto }) {
  const { t, i18n } = useTranslation();
  const [chosen, setChosen] = useState('');
  const [day, setDay] = useState('');
  const [start, setStart] = useState('');
  const services = profile.services ?? [];
  const service = services.find(item => item.slug === chosen) ?? services[0];
  const bookable = !!service && isBookable(service) && !!profile.bookingsOpen;
  const slots = useBookingSlots(slug, service?.slug ?? null, false, bookable);
  const days = (slots.isSuccess ? slots.data.days : []).filter(item =>
    item.available && item.slots.some(slot => (slot.remainingCapacity ?? 1) > 0));
  const selected = days.find(item => item.date === day) ?? days[0];
  const times = selected?.slots.filter(slot => (slot.remainingCapacity ?? 1) > 0) ?? [];
  const time = times.find(slot => slot.startUtc === start);
  const next = bookable
    ? time && buildBookingPath(slug, { service: service.slug, day: selected.date, start: time.startUtc })
    : buildInquiryPath(slug, { service: service?.slug });
  const field = 'block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2';
  return <>
    <h1 className="break-words text-xl font-semibold">{profile.legalName}</h1>
    {services.length > 0 && <label className="grid min-w-0 gap-1">{t('supplierSite.finder.service')}
      <select className={field} value={service.slug} onChange={event => {
        setChosen(event.target.value); setDay(''); setStart('');
      }}>
        {services.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
      </select>
    </label>}
    {bookable && <>
      {service.priceFromCents != null && <p>{t('supplierSite.services.from')} {formatMoney(service.priceFromCents, i18n.language, profile.currency)}</p>}
      {slots.isLoading ? <p role="status">{t('supplierShowcase.loading')}</p>
        : slots.isError ? <button className="min-h-11 underline" onClick={() => void slots.refetch()}>{t('supplierChannels.retry')}</button>
        : !days.length ? <p role="status">{t('supplierSite.service.noSlots')}</p> : (
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1">{t('supplierChannels.day')}
              <select className={field} value={selected.date} onChange={event => { setDay(event.target.value); setStart(''); }}>
                {days.map(item => <option key={item.date} value={item.date}>
                  {formatStayDate(item.date, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })}
                </option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1">{t('supplierChannels.when')}
              <select className={field} value={time?.startUtc ?? ''} onChange={event => setStart(event.target.value)}>
                <option value="">—</option>
                {times.map(slot => <option key={slot.startUtc} value={slot.startUtc}>
                  {slot.startLocal.slice(11, 16)}–{slot.endLocal.slice(11, 16)} · {t('supplierChannels.left', { n: slot.remainingCapacity ?? 1 })}
                </option>)}
              </select>
            </label>
          </div>
        )}
    </>}
    {next && <a className="rounded-lg bg-teal-800 px-4 py-3 text-center font-medium text-white" href={next} target="_blank" rel="noopener noreferrer">
      {t(bookable ? 'supplierChannels.continue' : 'supplierSite.cta.inquiry')}
    </a>}
  </>;
}
