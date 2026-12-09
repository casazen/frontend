import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Maximize2, Pause, Play } from 'lucide-react';
import { ShotCrop, type ShotRect } from './shot-crop';
import { useTilt } from './use-tilt';

interface DeckStep {
  key: string;
  time: string;
  image: string;
  ring: ShotRect;
  focus: { ox: number; oy: number; z: number };
  mobileCrop: ShotRect;
}

// Rectangles are in pixels of the 1600×1000 screenshots. Each focus is a 16:10 window of the screen around the control: z = 1600 / its
// width and ox, oy place its corner, so the zoomed screen fills the frame and the app's 16 px text reads at about 10–13 px in the 700 px stage at 1440.
const STEPS: DeckStep[] = [
  { key: 'arrivals', time: '07:30', image: '/site/ai/autopilot.webp', ring: { x: 1015, y: 812, w: 77, h: 44 }, focus: { ox: 54.4, oy: 69.9, z: 1.5 }, mobileCrop: { x: 505, y: 245, w: 590, h: 220 } },
  { key: 'messages', time: '09:00', image: '/site/ai/assistant.webp', ring: { x: 732, y: 710, w: 152, h: 48 }, focus: { ox: 100, oy: 73, z: 1.78 }, mobileCrop: { x: 720, y: 528, w: 470, h: 245 } },
  { key: 'cleaning', time: '11:00', image: '/site/ai/routines.webp', ring: { x: 851, y: 735, w: 51, h: 28 }, focus: { ox: 45.5, oy: 82.5, z: 1.7 }, mobileCrop: { x: 335, y: 440, w: 570, h: 330 } },
  { key: 'request', time: '13:00', image: '/site/ai/request.webp', ring: { x: 357, y: 956, w: 140, h: 44 }, focus: { ox: 47.8, oy: 100, z: 1.8 }, mobileCrop: { x: 340, y: 630, w: 520, h: 180 } },
  { key: 'price', time: '15:00', image: '/site/ai/price.webp', ring: { x: 357, y: 784, w: 160, h: 43 }, focus: { ox: 68, oy: 85, z: 1.42 }, mobileCrop: { x: 350, y: 505, w: 520, h: 140 } },
  { key: 'listing', time: '16:30', image: '/site/ai/listing.webp', ring: { x: 455, y: 185, w: 690, h: 90 }, focus: { ox: 50.1, oy: 17, z: 1.7 }, mobileCrop: { x: 465, y: 290, w: 540, h: 165 } },
  { key: 'marketing', time: '18:30', image: '/site/ai/marketing.webp', ring: { x: 330, y: 668, w: 152, h: 39 }, focus: { ox: 44, oy: 34, z: 1.7 }, mobileCrop: { x: 313, y: 540, w: 408, h: 190 } },
  { key: 'night', time: '23:00', image: '/site/ai/ask.webp', ring: { x: 455, y: 505, w: 690, h: 170 }, focus: { ox: 50.1, oy: 53.4, z: 1.7 }, mobileCrop: { x: 445, y: 386, w: 530, h: 294 } },
];

const FULL_SCREEN: ShotRect = { x: 0, y: 0, w: 1600, h: 1000 };

// idle: autoplay never started (server HTML, touch, reduced motion, narrow window); paused: the visitor pressed «Pausa»;
// stopped: the visitor chose a step, or the day reached 23:00. Only idle can turn into on by itself.
type Playback = 'idle' | 'on' | 'paused' | 'stopped';

function percent(part: number, whole: number): string {
  return `${((part / whole) * 100).toFixed(3)}%`;
}

function ringBox(ring: ShotRect, frame: ShotRect = FULL_SCREEN): CSSProperties {
  return {
    left: percent(ring.x - frame.x, frame.w),
    top: percent(ring.y - frame.y, frame.h),
    width: percent(ring.w, frame.w),
    height: percent(ring.h, frame.h),
  };
}

function holds(outer: ShotRect, inner: ShotRect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

// A 12-hour dial: 07:30 points between 7 and 8 (225deg) and 23:00 has gone round once more (690deg), so the hand always turns forward.
function handAngle(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return ((hours * 60 + minutes) / 720) * 360;
}

function StepShot({ step }: { step: DeckStep }) {
  const { t } = useTranslation();
  return (
    <div className="cz-deck-shotm">
      <div className="cz-deck-crop" style={{ maxWidth: `${step.mobileCrop.w}px` }}>
        <ShotCrop src={step.image} crop={step.mobileCrop} />
        {holds(step.mobileCrop, step.ring) ? <span aria-hidden="true" className="cz-deck-ring" style={ringBox(step.ring, step.mobileCrop)} /> : null}
      </div>
      <a className="cz-deck-full" href={step.image}>
        <Maximize2 aria-hidden="true" className="cz-deck-full__icon" />
        {t('site.dayDeck.openFull')}
      </a>
    </div>
  );
}

const id = 'ai-al-lavoro';

export function DayDeck() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [playback, setPlayback] = useState<Playback>('idle');
  const root = useRef<HTMLElement>(null);
  const device = useTilt<HTMLDivElement>(4);
  const total = STEPS.length;
  const current = STEPS[step];

  // Visibility lives in attributes, not in state: the CSS pauses the progress bar while the band is out of view, and holds the
  // first zoom until the visitor reaches the band. Autoplay starts once, when 60% of the band is on screen, and only where a
  // mouse can hover to pause it and the device is shown (the narrow layout would jump as panels open).
  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    const canPlay = motion && window.matchMedia('(pointer: fine)').matches && window.matchMedia('(min-width: 1280px)').matches;
    let seen = !motion;
    const observer = new IntersectionObserver(
      (entries) => {
        const ratio = entries[entries.length - 1].intersectionRatio;
        element.toggleAttribute('data-inview', ratio >= 0.3);
        if (!seen) {
          seen = ratio >= 0.3;
          element.toggleAttribute('data-rest', !seen);
        }
        if (canPlay && ratio >= 0.6) setPlayback((value) => (value === 'idle' ? 'on' : value));
      },
      { threshold: [0, 0.3, 0.6] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const choose = (index: number) => {
    setStep(index);
    setPlayback((value) => (value === 'idle' ? 'idle' : 'stopped'));
  };

  const toggle = () => {
    if (playback === 'on') {
      setPlayback('paused');
      return;
    }
    if (playback === 'stopped' && step === total - 1) setStep(0);
    setPlayback('on');
  };

  // The 7 seconds of a step are the CSS animation of its progress bar: hovering, focusing the steps or leaving the band pause the
  // animation, and so the advance, with no timer to keep in sync.
  const advance = (event: AnimationEvent<HTMLSpanElement>) => {
    if (event.target !== event.currentTarget || playback !== 'on') return;
    if (step === total - 1) setPlayback('stopped');
    else setStep(step + 1);
  };

  const position = t('site.dayDeck.position', { current: step + 1, total });

  return (
    <section
      ref={root}
      id={id}
      className="cz-deck"
      aria-labelledby={`${id}-title`}
      data-play={playback}
      data-playing={playback === 'on' ? 'true' : 'false'}
    >
      <div className="cz-deck-inner">
        <div className="cz-deck-head">
          <h2 id={`${id}-title`} className="cz-deck-title">
            {t('site.dayDeck.title')}
          </h2>
          <p className="cz-deck-intro">{t('site.dayDeck.intro')}</p>
        </div>

        <div className="cz-deck-grid">
          <div className="cz-deck-side">
            <ol className="cz-deck-steps">
              {STEPS.map((item, index) => {
                const open = index === step;
                const base = `${id}-${item.key}`;
                return (
                  <li key={item.key} className="cz-deck-step" data-open={open ? '' : undefined}>
                    <h3 className="cz-deck-step-head">
                      <button
                        type="button"
                        id={`${base}-button`}
                        className="cz-deck-step-button"
                        aria-expanded={open}
                        aria-controls={`${base}-panel`}
                        onClick={() => choose(index)}
                      >
                        <time className="cz-deck-time" dateTime={item.time}>
                          {t(`site.dayDeck.steps.${item.key}.time`)}
                        </time>
                        <span className="cz-deck-step-title">{t(`site.dayDeck.steps.${item.key}.title`)}</span>
                        <ChevronDown aria-hidden="true" className="cz-deck-chevron" />
                      </button>
                    </h3>
                    <div id={`${base}-panel`} className="cz-deck-panel" hidden={!open}>
                      <p className="cz-deck-text">{t(`site.dayDeck.steps.${item.key}.text`)}</p>
                      <p className="sr-only">{t('site.dayDeck.screen', { alt: t(`site.dayDeck.steps.${item.key}.alt`) })}</p>
                      <p className="sr-only">{t(`site.dayDeck.steps.${item.key}.ring`)}</p>
                      {open ? <StepShot step={item} /> : null}
                      <span className="cz-deck-progress" aria-hidden="true">
                        <span className="cz-deck-fill" onAnimationEnd={advance} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="cz-deck-controls">
              {playback !== 'idle' ? (
                <button type="button" className="cz-deck-toggle" onClick={toggle}>
                  {playback === 'on' ? <Pause aria-hidden="true" className="cz-deck-toggle__icon" /> : <Play aria-hidden="true" className="cz-deck-toggle__icon" />}
                  {t(playback === 'on' ? 'site.dayDeck.pause' : 'site.dayDeck.play')}
                </button>
              ) : null}
              <p className="cz-deck-count" aria-hidden="true">
                {position}
              </p>
            </div>
            <p className="sr-only" aria-live="polite" aria-atomic="true">
              {playback === 'on' ? '' : position}
            </p>
          </div>

          <div className="cz-deck-stage">
            <div ref={device} className="cz-deck-device">
              <div className="cz-deck-chrome" aria-hidden="true">
                <span className="cz-deck-dots">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="cz-deck-clock">{t(`site.dayDeck.steps.${current.key}.time`)}</span>
                <span className="cz-deck-dial" style={{ '--cz-hand': `${handAngle(current.time)}deg` } as CSSProperties}>
                  <span className="cz-deck-hand" />
                </span>
              </div>
              <div className="cz-deck-frame" data-step={step + 1}>
                {STEPS.map((item, index) => (
                  <div
                    key={item.key}
                    className="cz-deck-shot"
                    aria-hidden={index === step ? undefined : true}
                    style={{ '--ox': `${item.focus.ox}%`, '--oy': `${item.focus.oy}%`, '--z': item.focus.z } as CSSProperties}
                  >
                    <div className="cz-deck-lens">
                      <img
                        src={item.image}
                        alt={index === step ? t(`site.dayDeck.steps.${item.key}.alt`) : ''}
                        width={1600}
                        height={1000}
                        loading="lazy"
                        decoding="async"
                      />
                      <span aria-hidden="true" className="cz-deck-ring" style={ringBox(item.ring)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="cz-deck-caption">{t('site.dayDeck.caption')}</p>
      </div>
    </section>
  );
}
