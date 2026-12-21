import { useTranslation } from 'react-i18next';
import { Check, CircleHelp, Home, PlaneLanding, PlaneTakeoff, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { StatusTone } from '@/lib/status-dictionary';
import { todayInRome } from '@/lib/stay-dates';
import type { GuestMarketingConsent, GuestSummary } from '@/types';
import { guestConsentText, guestStayText, languageName, stayStatus, type GuestStayStatus } from '../lib/guest-list-insights';
import { GuestName } from './guest-name';

export function GuestNameWithEmail({ guest }: { guest: GuestSummary }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <GuestName guest={guest} />
      {guest.email ? <span className="ms-12 min-w-0 text-xs text-muted-foreground [overflow-wrap:anywhere]">{guest.email}</span> : null}
    </span>
  );
}

export function GuestCountryLanguage({ guest }: { guest: GuestSummary }) {
  const { i18n } = useTranslation();
  const country = guest.country?.trim();
  const language = languageName(guest.language, i18n.language);
  if (!country && !language) return <>—</>;
  return (
    <span className="flex min-w-0 flex-col">
      {country ? <span className="font-mono text-sm font-semibold">{country.toUpperCase()}</span> : null}
      {language ? <span className="text-xs text-muted-foreground">{language}</span> : null}
    </span>
  );
}

const STATUS_VIEW: Record<GuestStayStatus['kind'], { tone: StatusTone; icon: LucideIcon }> = {
  inHouse: { tone: 'success', icon: Home },
  arrivesToday: { tone: 'info', icon: PlaneLanding },
  arrivesTomorrow: { tone: 'info', icon: PlaneLanding },
  arrivesIn: { tone: 'neutral', icon: PlaneLanding },
  leftToday: { tone: 'neutral', icon: PlaneTakeoff },
};

export function GuestStayCell({ guest }: { guest: GuestSummary }) {
  const { t, i18n } = useTranslation();
  const text = guestStayText(guest, i18n.language);
  if (!text) return <>—</>;
  const status = stayStatus(guest, todayInRome());
  const view = status ? STATUS_VIEW[status.kind] : null;
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <span className="tabular-nums">{text}</span>
      {status && view ? (
        <StatusPill tone={view.tone} icon={view.icon} data-testid="guest-stay-status">
          {t(`guests.insights.stayStatus.${status.kind}`, status.kind === 'arrivesIn' ? { count: status.days } : undefined)}
        </StatusPill>
      ) : null}
    </span>
  );
}

const CONSENT_VIEW: Record<GuestMarketingConsent, { tone: StatusTone; icon: LucideIcon }> = {
  Granted: { tone: 'success', icon: Check },
  Refused: { tone: 'neutral', icon: X },
  ToAsk: { tone: 'warning', icon: CircleHelp },
};

export function GuestConsentPill({ guest }: { guest: GuestSummary }) {
  const { t } = useTranslation();
  if (!guest.marketingConsent) return <>—</>;
  const view = CONSENT_VIEW[guest.marketingConsent];
  return <StatusPill tone={view.tone} icon={view.icon}>{guestConsentText(guest, t)}</StatusPill>;
}
