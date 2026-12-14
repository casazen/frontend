import { ArrowRight, ChevronRight, CircleCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MODULES, MODULE_IDS, type ModuleId } from '../site-modules';
import { sitePageById } from '../site-pages';
import { AGENCY_MINIMUM_MONTHLY, formatEuro, SITE_ADDON_RATES, SITE_PLANS } from '../site-pricing';
import type { Preview } from './use-module-preview';
import { useTilt } from './use-tilt';

const MAP: { id: ModuleId; path: string }[] = [
  { id: 'pms', path: 'M257 230 V113 Q257 70 214 70 H146' },
  { id: 'channels', path: 'M343 230 V113 Q343 70 386 70 H454' },
  { id: 'booking', path: 'M300 230 H64' },
  { id: 'inbox', path: 'M300 230 H545' },
  { id: 'checkin', path: 'M257 230 V347 Q257 390 214 390 H146' },
  { id: 'revenue', path: 'M343 230 V347 Q343 390 386 390 H454' },
];

function ModuleIcon({ id }: { id: ModuleId }) {
  const { icon: Icon, tint } = MODULES[id];
  return <span aria-hidden="true" className="cz-module-icon" data-tint={tint}><Icon strokeWidth={1.8} /></span>;
}

const STAGES = ['arrival', 'stay', 'departure'] as const;

function AutomationExample() {
  const { t } = useTranslation();
  return (
    <ol className="cz-automation">
      {STAGES.map(stage => (
        <li key={stage}>
          <strong>{t(`site.modules.ai.journey.${stage}.when`)}</strong>
          {t(`site.modules.ai.journey.${stage}.action`)}
        </li>
      ))}
    </ol>
  );
}

export function ModuleText({ id }: { id: ModuleId }) {
  const { t, i18n } = useTranslation();
  const euro = (value: number) => formatEuro(value, i18n.language);
  const fees = SITE_ADDON_RATES;
  const prices = {
    ...Object.fromEntries(SITE_PLANS.map(plan => [plan.id, euro(plan.id === 'agency' ? AGENCY_MINIMUM_MONTHLY : plan.monthly)])),
    ai: euro(fees.ai.monthly), agencyAi: euro(fees.ai.agencyPerProperty),
    channels: euro(fees.channels.monthly), unit: euro(fees.channels.perProperty),
    check: euro(fees.identification.perCheck), nfc: euro(fees.identification.nfcSupplement),
    revenue: euro(fees.revenue.monthly), agencyRevenue: euro(fees.revenue.agencyPerProperty),
    crm: euro(fees.crm.monthly), agencyCrm: euro(fees.crm.agencyPerProperty),
    fiscal: euro(fees.fiscal.monthly), sdi: euro(fees.sdi.monthly), agencySdi: euro(fees.sdi.agencyPerProperty),
  };
  return (
    <>
      <div className="cz-module-body">
        <p>{t(`site.modules.${id}.detail`)}</p>
        {id === 'ai' && <AutomationExample />}
      </div>
      <p className="cz-module-plan">
        <CircleCheck aria-hidden="true" size={18} />
        {t(`site.modules.${id}.plan`, prices)}
      </p>
    </>
  );
}

export function ModuleMap({ link }: Pick<Preview, 'link'>) {
  const { t } = useTranslation();
  const aiLink = link('ai');
  const scene = useTilt<HTMLDivElement>(8);
  return (
    <div ref={scene} className="cz-module-map">
      <div className="cz-module-layer">
        <svg viewBox="0 0 600 460" fill="none" aria-hidden="true">
          {MAP.map(({ id, path }) => (
            <g key={id}>
              <path d={path} />
              <path d={path} className="cz-signal" pathLength="100" />
            </g>
          ))}
        </svg>
        <a {...aiLink} className="cz-module-core">
          <img src="/site/ai-core.webp" alt={t('site.modules.ai.name')} width="800" height="600" fetchPriority="high" />
        </a>
        {MAP.map(({ id }) => (
          <a {...link(id)} key={id} className="cz-module-node" data-node={id} aria-label={t(`site.modules.${id}.name`)}>
            <ModuleIcon id={id} />
            {id === 'inbox' || id === 'revenue' ? t(`site.overview.nodes.${id}`) : t(`site.modules.${id}.name`)}
          </a>
        ))}
      </div>
    </div>
  );
}

export function ModuleDirectory({ preview }: { preview: Preview }) {
  const { t } = useTranslation();
  const { link, dialog, selected } = preview;
  return (
    <section id="moduli" className="cz-directory" aria-labelledby="moduli-title">
      <div className="cz-directory-inner">
        <h2 id="moduli-title">{t('site.overview.directory')}</h2>
        <ul className="cz-modules">
          {MODULE_IDS.map(id => (
            <li key={id}>
              <a {...link(id)}>
                <ModuleIcon id={id} />
                <span>
                  <strong>{t(`site.modules.${id}.name`)}<ChevronRight aria-hidden="true" size={16} /></strong>
                  <span className="cz-module-line">{t(`site.modules.${id}.line`)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <a href={sitePageById('features').path} className="cz-directory-more">
          {t('site.overview.compare')} <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
      <dialog ref={dialog} onClose={preview.onClose} className="cz-module-dialog" aria-labelledby="module-name"
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t('site.overview.close')}><X aria-hidden="true" /></button>
          <ModuleIcon id={selected} />
          <h2 id="module-name">{t(`site.modules.${selected}.name`)}</h2>
          <ModuleText id={selected} />
          <a href={selected === 'ai' ? sitePageById('aiPms').path : '#prezzi'} onClick={() => dialog.current?.close()}>
            {t(selected === 'ai' ? 'site.overview.ai' : 'site.ai.hero.ctaPrices')} <ArrowRight aria-hidden="true" size={18} />
          </a>
        </div>
      </dialog>
    </section>
  );
}
