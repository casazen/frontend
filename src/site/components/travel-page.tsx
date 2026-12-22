import { useTranslation } from 'react-i18next';
import { sitePageById } from '../site-pages';
import { CardGrid, FeatureCard, PageHeader, Section } from './site-blocks';
import { HostComparison, TicinoTax } from './travel-tools';

const leisure = 'https://www.ticino.ch/it/destinazioni/';
const law = 'https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/legge/num/';
const trains = ['TILO', 'https://www.tilo.ch/'];
const ticket = ['Ticino Ticket', 'https://www.ticino.ch/it/ticino-ticket'];
const sources = {
  ticino: [trains, ticket, ['Ticino Turismo', 'https://www.ticino.ch/it/']],
  lugano: [trains, ['Lugano', leisure + 'citta/lugano'], ['Lugano Region', 'https://www.luganoregion.com/it/']],
  locarno: [trains, ['Locarno', leisure + 'citta/locarno'], ['Ascona', leisure + 'villaggi/ascona']],
  bellinzona: [trains, ['Bellinzona', leisure + 'citta/bellinzona'], ['Bellinzona e Valli', 'https://www.bellinzonaevalli.ch/it/']],
  ticinoTax: [['LTur · Art. 21–23', law + '463'], ['Art. 1 · 01.01.2025', law + '465'], ['Ticino Turismo', 'https://www.ticino.ch/it/partners/alloggi/tasse']],
  hostTools: [],
};
type Page = keyof typeof sources;
const routes: Page[] = ['ticino', 'lugano', 'locarno', 'bellinzona', 'ticinoTax', 'hostTools'];
const tips = ['a', 'b', 'c'] as const;
const links = 'cz-guide-index underline underline-offset-4';

export function TravelPage({ page }: { page: Page }) {
  const { t } = useTranslation();
  const tool = page === 'ticinoTax' || page === 'hostTools';
  const related = routes.filter(route => route !== page);
  const jump = (route: Page) => <a className={links} key={route} href={sitePageById(route).path}>{t(`site.travel.${route}.label`)}</a>;
  const taxLink = jump('ticinoTax');
  const areaLink = jump(page === 'ticino' ? 'lugano' : 'ticino');
  return (
    <>
      <PageHeader title={t(`site.travel.${page}.title`)} intro={t(`site.travel.${page}.intro`)}>
        {tool ? <a href="#calcolo" className={links}>{t('site.tools.start')}</a> : taxLink}
        {page === 'lugano' && <a className={links} href="#arrivo">{t('site.travel.lugano.arrival.jump')}</a>}
        {areaLink}
      </PageHeader>
      {page === 'lugano' && <Section id="arrivo" title={t('site.travel.lugano.arrival.title')} intro={t('site.travel.lugano.arrival.intro')} tone="cream">
        <CardGrid count={3}>
          {tips.map(key => <FeatureCard key={key} title={t(`site.travel.lugano.arrival.${key}.title`)} text={t(`site.travel.lugano.arrival.${key}.text`)} />)}
        </CardGrid>
        <p className="mt-7 max-w-3xl leading-relaxed text-ink-700">{t('site.travel.lugano.arrival.credit')}</p>
        <div className="mt-4 flex flex-wrap gap-x-6">
          <a className={links} href="https://www.tplsa.ch/8/51/newlinee-e-orari-funicolare---la-linea.html">{t('site.travel.lugano.arrival.rail')}</a>
          <a className={links} href="https://www.tplsa.ch/15/2/newa-linee-orari-linea-2.html">{t('site.travel.lugano.arrival.bus')}</a>
        </div>
      </Section>}
      {tool && <Section id="calcolo" title={t(`site.travel.${page}.heading`)} intro={t(`site.travel.${page}.hint`)}>
        {page === 'ticinoTax' ? <TicinoTax /> : <HostComparison />}
      </Section>}
      <Section title={t(`site.travel.${page}.section`)} tone={tool ? 'cream' : 'plain'}>
        <CardGrid count={3}>
          {tips.map(key => <FeatureCard key={key} title={t(`site.travel.${page}.${key}.title`)} text={t(`site.travel.${page}.${key}.text`)} />)}
        </CardGrid>
        <p className="mt-7 max-w-3xl leading-relaxed text-ink-700">{t(`site.travel.${page}.example`)}</p>
        {sources[page].length > 0 && <nav className="mt-4 flex flex-wrap gap-x-6" aria-label={t('site.tools.sources')}>
          {sources[page].map(([name, url]) => <a key={url} className={links} href={url}>{name}</a>)}
        </nav>}
      </Section>
      <nav className="cz-local-guides" aria-label={t('site.tools.next')}>
        <h2>{t('site.tools.next')}</h2>
        <ul>
          {related.map(id => <li key={id}>{jump(id)}</li>)}
          <li><a href={sitePageById(page === 'hostTools' ? 'shortRent' : 'lake').path}>{t(page === 'hostTools' ? 'site.nav.shortRent' : 'site.lake.label')}</a></li>
        </ul>
      </nav>
    </>
  );
}
