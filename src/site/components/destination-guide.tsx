import { useTranslation } from 'react-i18next';
import { sitePageById } from '../site-pages';
import { PageHeader, Section } from './site-blocks';

// Published municipal guides only. A travel guide does not imply bookable inventory.
const tips = ['one', 'two', 'three'] as const;
const cities = [
  ['como', 'Como'], ['bologna', 'Bologna'], ['firenze', 'Firenze'], ['roma', 'Roma'],
  ['torino', 'Torino'], ['venezia', 'Venezia'], ['napoli', 'Napoli'],
] as const;
const towns = [
  ['como', 'Como'], ['cernobbio', 'Cernobbio'], ['lezzeno', 'Lezzeno'],
  ['san-siro', 'San Siro'], ['gravedona-ed-uniti', 'Gravedona ed Uniti'],
] as const;
const timetables = [
  ['Navigazione Laghi', 'https://www.navigazionelaghi.it/biglietti-e-orari-lago-di-como/'],
  ['Trenord', 'https://www.trenord.it/linee-e-orari/'],
  ['ASF Autolinee', 'https://www.asfautolinee.it/'],
];
const link = 'cz-guide-index underline underline-offset-4';

export function DestinationGuide({ lake }: { lake: boolean }) {
  const { t } = useTranslation();
  const page = lake ? 'lake' : 'destinations';
  const other = lake ? 'destinations' : 'lake';
  return (
    <>
      <PageHeader title={t(`site.${page}.title`)} intro={t(`site.${page}.intro`)}
        preview={lake ? <img src="/site/lago-di-como.webp" alt="" className="aspect-[16/9] w-full rounded-3xl object-cover" /> : undefined}>
        <a className={link} href="#comuni">{t('site.destinations.costs')}</a>
        <a className={link} href={sitePageById(other).path}>{t(`site.${other}.label`)}</a>
      </PageHeader>
      <Section title={t(`site.${page}.choose`)}>
        <div className="grid gap-5 md:grid-cols-3">
          {tips.map(key => (
            <article key={key} className="rounded-3xl border border-ink-700/10 bg-white p-6 shadow-soft">
              <h3 className="font-display text-2xl font-semibold text-ink-800">{t(`site.${page}.${key}.title`)}</h3>
              <p className="mt-3 leading-relaxed text-ink-600">{t(`site.${page}.${key}.text`)}</p>
            </article>
          ))}
        </div>
        {lake && <nav aria-label={t('site.lake.travel')} className="mt-6 flex flex-wrap gap-x-6">
          {timetables.map(([name, href]) => <a className={link} key={href} href={href}>{name}</a>)}
        </nav>}
      </Section>
      <Section id="comuni" tone="cream" title={t('site.destinations.tax')} intro={t('site.destinations.note')}>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {(lake ? towns : cities).map(([slug, name]) => <li className="border-b border-ink-700/10 py-2" key={slug}>
            <a className={link} href={'/p/tassa-soggiorno/' + slug}>{t('site.destinations.calculate', { name })}</a>
          </li>)}
        </ul>
      </Section>
    </>
  );
}
