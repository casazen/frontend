import type { TFunction } from 'i18next';
import type { MarketingSettings } from '@/api/marketing-studio.api';
import { CADENCE_KEYS } from './settings-rules';

export type MarketingChoiceId = 'voice' | 'houses' | 'rules' | 'newsletter';

export interface MarketingChoice {
  id: MarketingChoiceId;
  label: string;
  value: string;
}

interface Named {
  id: string;
  name: string;
}

const base = 'marketingHub.settingsWizard';
const SUMMARY_LENGTH = 140;

const filled = (value: string | undefined) => (value ?? '').trim() !== '';

/** What the host chose for the campaigns, in one line per step of the procedure. */
export function marketingChoices(settings: MarketingSettings, houses: readonly Named[], groups: readonly Named[], t: TFunction): MarketingChoice[] {
  const voice = settings.voice.trim();
  const detailed = houses.filter(({ id }) => filled(settings.propertyUrls[id]) || filled(settings.propertyNotes[id])).length;
  const { enabled, cadenceDays, propertyId, segmentId } = settings.newsletter;
  const cadence =
    cadenceDays in CADENCE_KEYS
      ? t(`${base}.newsletter.cadenceOptions.${CADENCE_KEYS[cadenceDays as keyof typeof CADENCE_KEYS]}`)
      : t(`${base}.newsletter.cadenceCustom`, { count: cadenceDays });
  const nameOf = (list: readonly Named[], id: string | null | undefined) => list.find((item) => item.id === id)?.name ?? '—';
  const values: Record<MarketingChoiceId, string> = {
    voice: voice === '' ? t(`${base}.review.voiceEmpty`) : voice.length > SUMMARY_LENGTH ? `${voice.slice(0, SUMMARY_LENGTH).trimEnd()}…` : voice,
    houses: detailed > 0 ? t(`${base}.review.housesValue`, { count: detailed }) : t(`${base}.review.housesNone`),
    rules: [
      t(`${base}.rules.limit.summary.${settings.monthlyEmailLimit}`),
      t(`${base}.review.loyalLine`, { count: settings.loyalStays }),
      t(`${base}.review.lostLine`, { count: settings.lostMonths }),
    ].join('\n'),
    newsletter: enabled
      ? `${cadence}\n${t(`${base}.review.newsletterTo`, { house: nameOf(houses, propertyId), group: nameOf(groups, segmentId) })}`
      : t(`${base}.review.newsletterOff`),
  };
  return (Object.keys(values) as MarketingChoiceId[]).map((id) => ({ id, label: t(`${base}.steps.${id}`), value: values[id] }));
}
