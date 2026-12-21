import { useTranslation } from 'react-i18next';

// Editorial illustrations of the three CasaZen demo scenarios. Never construct stay cards,
// property URLs, structured listings, prices, availability or analytics impressions for them.
const examples = [
  ['lake', '/site/lago-di-como.webp'],
  ['brera', '/service-covers/bedroom.jpg'],
  ['balcony', '/service-covers/breakfast.jpg'],
] as const;

export function ExampleHomes() {
  const { t } = useTranslation();
  return (
    <div data-testid="search-no-results" data-reason="none" data-nosnippet="">
      <div className="sr-cards" data-testid="example-homes">
        {examples.map(([key, image]) => (
          <article key={key} className="hcard hcard--row pointer-events-none">
            <div className="hcard__media">
              <img className="aspect-[4/3] w-full object-cover" alt="" src={image} loading="lazy" />
              <div className="hcard__badges">
                <span className="hcard__chip">{t('platformSearch.examples.badge')}</span>
              </div>
            </div>
            <div className="hcard__body">
              <h3 className="hcard__title">{t(`platformSearch.examples.${key}.name`)}</h3>
              <p className="hcard__facts">{t(`platformSearch.examples.${key}.facts`)}</p>
              <p className="hcard__zone">{t(`platformSearch.examples.${key}.detail`)}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
