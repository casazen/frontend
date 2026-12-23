import { useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Target, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GUIDE_PARAM, GUIDES, guideOf, guideTitleKey, type GuideKey } from './guides';
import { GuideHint } from './guide-hint';
import { useGuidedTarget } from './use-guided-target';

const HOME_PATH = '/app/short-rent';
const LINK = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring';

/** What the person came to do, over the page an activity opened (`?guide=<work>`), while the control that does it is brought in front of them and marked. */
export function GuideBanner() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const guide = guideOf(params.get(GUIDE_PARAM));
  return guide ? <GuidedStep key={`${pathname}:${guide}`} guide={guide} /> : null;
}

function GuidedStep({ guide }: { guide: GuideKey }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const ref = useRef<HTMLElement>(null);
  const { state, next } = useGuidedTarget(guide, ref);
  const step = GUIDES[guide];
  const other = 'other' in step ? step.other : undefined;

  const otherAddress = () => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(other?.search ?? {})) next.set(name, value);
    return `${pathname}?${next}`;
  };
  const close = () => setParams((current) => {
    const next = new URLSearchParams(current);
    next.delete(GUIDE_PARAM);
    return next;
  }, { replace: true });

  const body = state === 'missing' ? t('guidedPath.missing')
    : state === 'left' ? t('guidedPath.left')
      : t(`guidedPath.step.${guide}.body`);

  return (
    <aside ref={ref} aria-label={t('guidedPath.label')} data-testid="guide-banner" data-guide-key={guide} data-state={state}
      className="sticky top-[var(--header-height)] z-20 mb-4 rounded-lg border border-l-4 border-l-primary bg-card px-3 py-2 shadow-md sm:px-4 lg:[main:has(>[data-app-viewport])>&]:top-0">
      <div className="flex items-start gap-3">
        <Target aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary-text" />
        <div className="min-w-0 flex-1" role="status">
          <p className="font-semibold wrap-anywhere">{t(guideTitleKey(guide))}</p>
          <p className="text-sm wrap-anywhere">{body}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="-me-1 size-11 shrink-0" onClick={close} aria-label={t('guidedPath.close')} data-testid="guide-close">
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 ps-8">
        {other && state !== 'left' ? (
          <Link to={otherAddress()} replace className={LINK} data-testid="guide-other">{t(`guidedPath.other.${other.key}`)}</Link>
        ) : null}
        <Link to={HOME_PATH} className={LINK} data-testid="guide-back"><ArrowLeft aria-hidden="true" className="size-4" />{t('guidedPath.back')}</Link>
      </div>
      {next ? <GuideHint key={next.kind} next={next} /> : null}
    </aside>
  );
}
