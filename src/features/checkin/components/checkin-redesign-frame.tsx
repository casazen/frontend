import type { CSSProperties, ReactNode } from 'react';
import { Check, ChevronLeft, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { STEP_LABEL } from '../lib/checkin-steps';
import './checkin-redesign.css';

export interface CheckInFrameInfo {
  hostName: string;
  photo?: string;
  backHref: string;
  wifi?: string | null;
}

export function CheckInRedesignFrame({ frame, propertyName, steps, current, stepIndex, children }: {
  frame: CheckInFrameInfo;
  propertyName?: string | null;
  steps: readonly number[];
  current: number;
  stepIndex: number;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const place = propertyName ? t('checkin.redesign.eyebrow', { property: propertyName }) : t('checkin.guestCheckIn');
  const state = (index: number) => index < stepIndex ? 'done' : index === stepIndex ? 'current' : 'next';
  const stateLabel = { done: t('checkin.redesign.done'), current: t('checkin.redesign.current'), next: t('checkin.redesign.next') };
  return (
    <div className="ck-frame" data-testid="checkin-redesign">
      <aside className="ck-side" aria-label={t('checkin.guestCheckIn')}
        style={frame.photo ? { '--ck-photo': `url("${encodeURI(frame.photo)}")` } as CSSProperties : undefined}>
        <Link to={frame.backHref} className="ck-side-back"><ChevronLeft aria-hidden="true" />{t('checkin.redesign.back')}</Link>
        <div>
          <p className="ck-eyebrow">{place}</p>
          <p className="ck-side-title">{t('checkin.redesign.title', { count: steps.length })}</p>
        </div>
        <ol className="ck-side-steps">
          {steps.map((id, index) => (
            <li key={id} data-state={state(index)} aria-current={index === stepIndex ? 'step' : undefined}>
              <span className="ck-side-number" aria-hidden="true">{index < stepIndex ? <Check /> : index + 1}</span>
              <span>
                <strong>{t(STEP_LABEL[id])}</strong>
                <small>{stateLabel[state(index)]}</small>
              </span>
            </li>
          ))}
        </ol>
        <p className="ck-side-privacy">{t('checkin.redesign.privacy', { host: frame.hostName })}</p>
      </aside>

      <div className="ck-main">
        <header className="ck-head">
          <div className="ck-head-row">
            <Link to={frame.backHref} className="ck-head-back" aria-label={t('checkin.redesign.back')}><ChevronLeft aria-hidden="true" /></Link>
            <div className="ck-head-text">
              <small>{place}</small>
              <strong>{t(STEP_LABEL[current])}</strong>
            </div>
            <span className="ck-head-count">{t('checkin.redesign.count', { step: stepIndex + 1, total: steps.length })}</span>
          </div>
          <ol className="ck-bar" aria-label={t('checkin.stepOf', { step: stepIndex + 1, total: steps.length })}>
            {steps.map((id, index) => (
              <li key={id} data-state={state(index)} aria-current={index === stepIndex ? 'step' : undefined}>
                <span aria-hidden="true" />{t(STEP_LABEL[id])}
              </li>
            ))}
          </ol>
        </header>
        <div className="ck-content">
          {children}
          {stepIndex === 0 && <p className="ck-unlock"><Lock aria-hidden="true" />{t('checkin.redesign.unlock')}</p>}
        </div>
      </div>
    </div>
  );
}
