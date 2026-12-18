import { useEffect, useState } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, Clock, Copy, KeyRound, Lock, MapPin, MessageCircle, ScrollText, Wifi } from 'lucide-react';
import type { Language } from './guest-host-extra-model';
import { wifiPassword } from './guide-steps';
import { guideSections, type GuideSectionView } from './guide-sections';
import { GuideSectionBody } from './house-guide';
import type { guideFields, HouseGuide } from './house-guide-fields';
import type { RedesignText } from './stay-redesign-copy';
import { StayPageHead } from './stay-page-head';
import './stay-guide.css';

type GuideField = (typeof guideFields)[number];
type Tone = 'green' | 'blue' | 'amber' | 'orange';

const tones: Partial<Record<string, Tone>> = {
  arrival: 'blue', access: 'green', wifi: 'green', parking: 'blue', checkInHours: 'amber', house: 'green',
  departure: 'orange', checkOutHours: 'amber', contacts: 'orange', localTips: 'blue',
};

export function StayGuide({ say, language, stay, hostName, photo, checkedIn, checkInFrom, checkOutBy, mediaPath, labels, stepOf, backHref, chatHref, accessCode }: {
  say: RedesignText;
  language: Language;
  stay: { propertyName: string; city: string; address: string | null; guide: HouseGuide; houseRules?: string | null; accessCodeAvailable?: boolean };
  hostName: string;
  photo?: string;
  checkedIn: boolean;
  checkInFrom?: string | null;
  checkOutBy?: string | null;
  mediaPath: string;
  labels: Record<GuideField, string>;
  stepOf: (step: number, total: number) => string;
  backHref: string;
  chatHref: string;
  accessCode: UseMutationResult<{ code: string }, Error, void>;
}) {
  const { hash } = useLocation();
  const wifi = stay.guide.wifi?.trim();
  const sections = guideSections(stay.guide, (field) => labels[field])
    .filter((section) => section.id !== 'wifi' || section.blocks || section.media.length > 0);
  const addressLine = [stay.address, stay.city].filter(Boolean).join(', ');
  const rules = stay.houseRules?.trim();

  useEffect(() => {
    const target = hash.startsWith('#guide-') ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (!target) return;
    if (target instanceof HTMLDetailsElement) target.open = true;
    target.scrollIntoView({ block: 'start' });
  }, [hash, sections.length]);

  return (
    <main className="sg-page sz-sub" data-testid="guest-stay-guide" lang={language}>
      <StayPageHead photo={photo} title={say('tabGuide')} subtitle={stay.city ? `${stay.propertyName} · ${stay.city}` : stay.propertyName}
        backHref={backHref} backLabel={say('back')} />

      <div className="sg-body">
        <div className="sg-keys">
          <section className="sg-key sg-code" aria-labelledby="sg-code-title" data-tone="dark">
            <div className="sg-key-head">
              <span className="sg-key-icon">{stay.accessCodeAvailable ? <KeyRound aria-hidden="true" /> : <Lock aria-hidden="true" />}</span>
              <h2 id="sg-code-title">{say('entryCode')}</h2>
              {stay.accessCodeAvailable && (
                <button type="button" className="sg-reveal" disabled={accessCode.isPending} aria-busy={accessCode.isPending}
                  aria-expanded={Boolean(accessCode.data?.code)} aria-controls="sg-code-value"
                  onClick={() => accessCode.data?.code ? accessCode.reset() : accessCode.mutate()}>
                  {say(accessCode.data?.code ? 'hideCode' : 'showCode')}
                </button>
              )}
            </div>
            <div id="sg-code-value" role="status">
              {accessCode.data?.code ? (
                <div className="sg-code-row">
                  <p className="sg-code-value" data-testid="guest-access-code">{accessCode.data.code}</p>
                  <CopyButton say={say} value={accessCode.data.code} name={say('entryCode')} />
                </div>
              ) : !stay.accessCodeAvailable && <p className="sg-key-note">{say(checkedIn ? 'codeWaiting' : 'codeLocked')}</p>}
            </div>
            {accessCode.isError && <p role="alert" className="sg-key-note">{say('failed')}</p>}
          </section>

          <section id={sections.some((section) => section.id === 'wifi') ? undefined : 'guide-wifi'} className="sg-key" aria-labelledby="sg-wifi-title" data-tone="green">
            <div className="sg-key-head">
              <span className="sg-key-icon"><Wifi aria-hidden="true" /></span>
              <h2 id="sg-wifi-title">{say('wifi')}</h2>
              {wifi && <CopyButton say={say} value={wifiPassword(wifi) ?? wifi} name={say('wifi')} />}
            </div>
            {wifi ? <p className="sg-wifi" data-testid="guest-guide-wifi">{wifi}</p> : <p className="sg-key-note">{say(checkedIn ? 'wifiInGuide' : 'wifiLocked')}</p>}
          </section>

          <section className="sg-key" aria-labelledby="sg-address-title" data-tone="blue">
            <div className="sg-key-head">
              <span className="sg-key-icon"><MapPin aria-hidden="true" /></span>
              <h2 id="sg-address-title">{say('address')}</h2>
            </div>
            {stay.address ? <>
              <p className="sg-key-text">{addressLine}</p>
              <a className="sg-key-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine)}`}
                target="_blank" rel="noreferrer" data-testid="guest-guide-maps">{say('openMaps')}<ChevronRight aria-hidden="true" /></a>
            </> : <p className="sg-key-note">{stay.city ? `${stay.city} · ` : ''}{say('addressLocked')}</p>}
          </section>

          {(checkInFrom || checkOutBy) && (
            <section className="sg-key" aria-labelledby="sg-hours-title" data-tone="amber">
              <div className="sg-key-head">
                <span className="sg-key-icon"><Clock aria-hidden="true" /></span>
                <h2 id="sg-hours-title">{say('hours')}</h2>
              </div>
              {checkInFrom && <p className="sg-key-text">{say('arrivalFrom', { time: checkInFrom })}</p>}
              {checkOutBy && <p className="sg-key-text">{say('departureBy', { time: checkOutBy })}</p>}
            </section>
          )}

          <section className="sg-ask" aria-label={say('questionTitle')}>
            <span className="sg-key-icon"><MessageCircle aria-hidden="true" /></span>
            <div><strong>{say('questionTitle')}</strong><small>{say('questionHint', { name: hostName })}</small></div>
            <Link to={chatHref} aria-label={say('writeTo', { name: hostName })}>{say('write')}</Link>
          </section>
        </div>

        <div className="sg-main">
          {sections.length > 2 && (
            <nav className="sg-index" aria-label={say('inGuide')}>
              <h2>{say('inGuide')}</h2>
              <ul>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#guide-${section.id}`} onClick={() => openSection(section.id)}>
                      <section.Icon aria-hidden="true" />{section.label}
                    </a>
                  </li>
                ))}
                {rules && <li><a href="#guide-rules"><ScrollText aria-hidden="true" />{say('rules')}</a></li>}
              </ul>
            </nav>
          )}

          {sections.length === 0 && !rules && <p className="sg-empty">{say('guideEmpty')}</p>}

          <div className="sg-sections">
            {sections.map((section) => <GuideCard key={section.id} section={section} mediaPath={mediaPath} stepOf={stepOf} />)}
            {rules && (
              <section id="guide-rules" className="sg-rules" aria-labelledby="sg-rules-title">
                <h2 id="sg-rules-title"><span className="sg-icon"><ScrollText aria-hidden="true" /></span>{say('rules')}</h2>
                <p>{rules}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function openSection(id: string) {
  const target = document.getElementById(`guide-${id}`);
  if (target instanceof HTMLDetailsElement) target.open = true;
}

function GuideCard({ section, mediaPath, stepOf }: { section: GuideSectionView; mediaPath: string; stepOf: (step: number, total: number) => string }) {
  return (
    <details id={`guide-${section.id}`} className="sg-section" open={section.open} data-guide-field={section.id} data-tone={tones[section.id] ?? 'green'}>
      <summary>
        <span className="sg-icon"><section.Icon aria-hidden="true" /></span>
        <span className="sg-section-title">{section.label}</span>
        <ChevronDown aria-hidden="true" className="sg-chevron" />
      </summary>
      <div className="sg-section-body">
        <GuideSectionBody section={section} mediaPath={mediaPath} stepOf={stepOf} />
      </div>
    </details>
  );
}

function CopyButton({ say, value, name }: { say: RedesignText; value: string; name: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!navigator.clipboard) return null;
  return (
    <button type="button" className="sg-copy" aria-label={say('copyNamed', { name })}
      onClick={() => { void navigator.clipboard.writeText(value).then(() => setCopied(true), () => undefined); }}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{say(copied ? 'copied' : 'copy')}</span>
    </button>
  );
}
