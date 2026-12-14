import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import type { AreaId } from './area-prism';

const homes = ['Villa Iris', 'Casa Luna', 'Loft Como'];
const guests = ['Rossi', 'Weber', 'Martin', 'Silva'];
const jobs = ['note', 'laundry', 'delivery'];
const covers = {
  short: '/site/lago-di-como.webp', long: '/service-covers/bedroom.jpg',
  agency: '/site/lago-di-como.webp', supplier: '/service-covers/towels.jpg',
};

export function AreaPreview({ area }: { area: AreaId }) {
  const { t } = useTranslation();
  const label = (key: string) => t(`site.areas.${area}.${key}`);
  const alt = label('alt');
  const heading = label('heading');
  const badge = label('badge');
  const note = label('note');
  return (
    <div className="cz-prism__screen" role="img" aria-label={alt}>
      <div className="cz-sample" aria-hidden="true">
        <div className="cz-sample-cover" style={{ backgroundImage: `linear-gradient(90deg,#08292bea, #08292b28), url(${covers[area]})` }}>
          <strong>{heading}</strong><span>{badge}</span>
        </div>
        {area === 'short' && <div className="cz-week">
          <b>{t('site.areas.period')}</b>{[9,10,11,12,13,14,15].map(day => <span key={day}>{day}</span>)}
          {homes.map((name,i) => <b key={name} style={{ gridRow: i+2, gridColumn: 1 }}>{name}</b>)}
          {guests.map(name => <i key={name}>{name}</i>)}
        </div>}
        {area === 'long' && <div className="cz-rents">
          <strong>{t('site.areas.paid')} · 6/6</strong>
          {t('site.areas.months').split(' ').map(month => <span key={month}><CheckCircle2 />{month}</span>)}
        </div>}
        {area === 'agency' && <div className="cz-report">
          <span>{t('site.areas.occupancy')}<strong>86%</strong></span>
          <span>{t('site.areas.stays')}<strong>24</strong></span>
          <div>{[34,48,43,66,59,78,93].map(h => <i key={h} style={{height:h+'%'}} />)}</div>
        </div>}
        {area === 'supplier' ? <div className="cz-jobs">
          {jobs.map((job,i) => <div key={job}>
            {i === 0 ? <CheckCircle2 /> : <Clock3 />}<b>{['09:00','11:00','14:00'][i]}</b>
            {label(job)}<span>{homes[i]}</span>
          </div>)}
        </div> : <div className="cz-sample-note">{area === 'short' ? <Sparkles /> : <CheckCircle2 />}{note}</div>}
      </div>
    </div>
  );
}
