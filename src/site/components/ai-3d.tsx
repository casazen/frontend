import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CasaZenMark, CasaZenRing } from '@/components/brand/casazen-mark';
import { useTilt } from './use-tilt';

export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useTilt<HTMLDivElement>(6);
  return (
    <div ref={ref} className={`cz-3d-tilt ${className}`}>
      <div className="cz-3d-tilt__body h-full">{children}</div>
    </div>
  );
}

/** The CasaZen ring three times, turning on three axes around the house of the logo: the "AI core" of the hero. */
export function AiCore({ size = 220 }: { size?: number }) {
  return (
    <div aria-hidden="true" className="cz-3d-core" style={{ width: size, height: size }}>
      <div className="cz-3d-core__glow" />
      <div className="cz-3d-core__orbit cz-3d-core__orbit--a">
        <CasaZenRing size={size} color="#e2622d" />
      </div>
      <div className="cz-3d-core__orbit cz-3d-core__orbit--b">
        <CasaZenRing size={size * 0.82} color="#ff9b6b" />
      </div>
      <div className="cz-3d-core__orbit cz-3d-core__orbit--c">
        <CasaZenRing size={size * 0.64} color="#9fd0cf" />
      </div>
      <div className="cz-3d-core__house">
        <CasaZenMark size={size * 0.34} tone="dark" />
      </div>
    </div>
  );
}

const HERO_CHIPS = ['reply', 'cleaning', 'price', 'document', 'checkin'] as const;

/**
 * The hero scene: two real screens of the app in depth, the AI core in front of them and the automations that it is running as chips
 * floating at different depths. The screens are pictures of the app with example data; the chips are decoration with a short text
 * each (`site.ai.hero.chips.*`), the same things the sections below explain.
 */
export function AiHeroScene() {
  const { t } = useTranslation();
  const stage = useTilt<HTMLDivElement>(10);
  return (
    <div ref={stage} className="cz-3d-stage relative mx-auto w-full max-w-[40rem]">
      <div className="cz-3d-scene">
        <figure className="cz-3d-screen cz-3d-screen--back">
          <img
            src="/site/ai/routines.webp"
            alt={t('site.ai.gallery.routines.alt')}
            width={1440}
            height={900}
            decoding="async"
            className="block h-auto w-full"
          />
        </figure>
        <figure className="cz-3d-screen cz-3d-screen--front">
          <img
            src="/site/ai/assistant.webp"
            alt={t('site.ai.gallery.assistant.alt')}
            width={1440}
            height={900}
            fetchPriority="high"
            decoding="async"
            className="block h-auto w-full"
          />
        </figure>
        <div className="cz-3d-scene__core">
          <AiCore size={176} />
        </div>
        <ul className="cz-3d-chips" aria-label={t('site.ai.hero.chipsLabel')}>
          {HERO_CHIPS.map((chip, index) => (
            <li key={chip} className={`cz-3d-chip cz-3d-chip--${index + 1}`}>
              <span aria-hidden="true" className="cz-3d-chip__dot" />
              {t(`site.ai.hero.chips.${chip}`)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
