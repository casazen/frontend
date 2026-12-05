import type { QueryKey } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { ApiClient } from '@/api/client';
import { propertiesApi } from '@/api/properties.api';
import { announcePropertyTexts, type PropertyTextFields } from '@/features/properties/lib/property-text-updates';
import type { HouseGuide } from '@/features/guest-portal/house-guide-fields';
import { PROPERTIES_KEY } from '@/queries/use-properties';
import type { UpdatePropertyDto } from '@/types/property.types';

export type GuideSection = 'arrival' | 'house' | 'departure' | 'parking' | 'localTips';
export type DraftKindId = GuideSection | 'chatReplies' | 'houseRules' | 'listing' | 'extras';

/** Who may ask for a kind of draft: the guest portal ones need its flag and `guestportal.manage`, all need `property.write`. */
export interface DraftGates {
  portal: boolean;
  property: boolean;
}

export type DraftSource = 'ai' | 'property' | 'web';

export interface DraftPart {
  id: string;
  /** The name of the field the text goes to, when the draft fills more than one. */
  labelKey?: string;
  label?: string;
  text: string;
  /** What the approval replaces, when there is something. */
  current?: string | null;
}

type ExtraPricing = 'Fixed' | 'PerNight' | 'PerGuest' | 'PerUnit';
type ExtraCalendar = 'None' | 'EarlyCheckIn' | 'LateCheckOut';

export interface ExtraDraft {
  name: string;
  description: string;
  price: number;
  pricing: ExtraPricing;
  calendar: ExtraCalendar;
  duringStay: boolean;
}

export interface PreparedDraft {
  parts: DraftPart[];
  source: DraftSource;
  extras?: (ExtraDraft & { saved?: boolean })[];
}

export interface DraftKind {
  gate: keyof DraftGates;
  prepare: (propertyId: string, request: string, attempt: number, text: { t: TFunction; language: string }) => Promise<PreparedDraft>;
  save: (propertyId: string, draft: PreparedDraft) => Promise<void>;
  invalidate: (propertyId: string) => QueryKey[];
  /** Shown under the draft: what an approval does, when it is not plain. */
  noteKey?: string;
  savedKey: string;
}

export class EmptyDraftError extends Error {
  readonly messageKey: string;

  constructor(messageKey = 'ask.draft.failed') {
    super('empty draft');
    this.messageKey = messageKey;
  }
}

const DRAFT_TIMEOUT_MS = 60_000;
const NEW_EXTRA = '00000000-0000-0000-0000-000000000000';
const guidePath = (propertyId: string) => `/properties/${encodeURIComponent(propertyId)}/guest-house-guide`;
const extrasPath = (propertyId: string) => `/properties/${encodeURIComponent(propertyId)}/guest-host-extras`;
const optional = <T,>(read: Promise<T>) => read.catch(() => null);

interface GuideSectionDraft {
  section: string;
  text: string;
  source: DraftSource;
}

interface PropertyTextDraft {
  kind: string;
  fields: Record<string, string>;
  source: DraftSource;
}

function askGuideSection(propertyId: string, section: string, request: string, attempt: number) {
  return ApiClient.post<GuideSectionDraft | undefined>(
    '/ask/guide-drafts',
    { propertyId, section, request: request || undefined, attempt },
    { timeout: DRAFT_TIMEOUT_MS },
  );
}

async function saveGuide(propertyId: string, draft: PreparedDraft) {
  // Read again just before writing: the other sections may have changed since the draft was prepared, and only these are replaced.
  const latest = await ApiClient.get<HouseGuide>(guidePath(propertyId));
  await ApiClient.put(guidePath(propertyId), { ...latest, ...Object.fromEntries(draft.parts.map((part) => [part.id, part.text])) });
}

const guideKeys = (propertyId: string): QueryKey[] => [
  ['guest-house-guide', propertyId],
  ['guest-portal-setup', propertyId],
];

function guideSection(section: GuideSection): DraftKind {
  return {
    gate: 'portal',
    prepare: async (propertyId, request, attempt) => {
      const [draft, guide] = await Promise.all([
        askGuideSection(propertyId, section, request, attempt),
        optional(ApiClient.get<HouseGuide>(guidePath(propertyId))),
      ]);
      if (!draft?.text?.trim()) throw new EmptyDraftError();
      return { source: draft.source, parts: [{ id: section, text: draft.text, current: guide?.[section] }] };
    },
    save: saveGuide,
    invalidate: guideKeys,
    savedKey: 'ask.draft.saved',
  };
}

const CHAT_PARTS = [
  { id: 'checkInHours', labelKey: 'guestPortal.guide.checkInHours' },
  { id: 'checkOutHours', labelKey: 'guestPortal.guide.checkOutHours' },
] as const;

const chatReplies: DraftKind = {
  gate: 'portal',
  prepare: async (propertyId, request, attempt) => {
    const [checkIn, checkOut, guide] = await Promise.all([
      ...CHAT_PARTS.map((part) => askGuideSection(propertyId, part.id, request, attempt)),
      optional(ApiClient.get<HouseGuide>(guidePath(propertyId))),
    ] as const);
    const drafts = [checkIn, checkOut] as (GuideSectionDraft | undefined)[];
    if (drafts.some((draft) => !draft?.text?.trim())) throw new EmptyDraftError();
    return {
      // If either text was written by the AI, the preview asks the host to check both.
      source: drafts.some((draft) => draft?.source === 'ai') ? 'ai' : 'property',
      parts: CHAT_PARTS.map((part, index) => ({ ...part, text: drafts[index]!.text, current: (guide as HouseGuide | null)?.[part.id] })),
    };
  },
  save: saveGuide,
  invalidate: guideKeys,
  noteKey: 'ask.draft.chatNote',
  savedKey: 'ask.draft.chatSaved',
};

function propertyText(
  kind: 'houseRules' | 'listing',
  parts: readonly { id: 'houseRules' | 'listingTitle' | 'description'; labelKey?: string }[],
  noteKey?: string,
): DraftKind {
  return {
    gate: 'property',
    prepare: async (propertyId, request, attempt) => {
      const [draft, property] = await Promise.all([
        ApiClient.post<PropertyTextDraft | undefined>(
          '/ask/property-drafts',
          { propertyId, kind, request: request || undefined, attempt },
          { timeout: DRAFT_TIMEOUT_MS },
        ),
        optional(propertiesApi.getById(propertyId)),
      ]);
      if (parts.some((part) => !draft?.fields?.[part.id]?.trim())) throw new EmptyDraftError();
      return {
        source: draft!.source,
        parts: parts.map((part) => ({ ...part, text: draft!.fields[part.id], current: property?.[part.id] })),
      };
    },
    save: async (propertyId, draft) => {
      const fields = Object.fromEntries(draft.parts.map((part) => [part.id, part.text])) as PropertyTextFields;
      // PUT /properties/{id} changes only the fields it receives: the rest of the property stays as it is.
      await propertiesApi.update(propertyId, fields as UpdatePropertyDto);
      announcePropertyTexts(propertyId, fields);
    },
    invalidate: () => [[PROPERTIES_KEY]],
    noteKey,
    savedKey: 'ask.draft.propertySaved',
  };
}

const PRICING_KEYS: Record<ExtraPricing, string> = {
  Fixed: 'ask.draft.extrasPricing.fixed',
  PerNight: 'ask.draft.extrasPricing.perNight',
  PerGuest: 'ask.draft.extrasPricing.perGuest',
  PerUnit: 'ask.draft.extrasPricing.perUnit',
};

const extras: DraftKind = {
  gate: 'portal',
  prepare: async (propertyId, request, attempt, { t, language }) => {
    const draft = await ApiClient.post<{ extras: ExtraDraft[]; source: DraftSource } | undefined>(
      '/ask/extras-drafts',
      { propertyId, request: request || undefined, attempt },
      { timeout: DRAFT_TIMEOUT_MS },
    );
    if (!draft?.extras?.length) throw new EmptyDraftError('ask.draft.extrasNone');
    const price = new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' });
    return {
      source: draft.source,
      extras: draft.extras.map((extra) => ({ ...extra })),
      parts: draft.extras.map((extra, index) => ({
        id: String(index),
        label: extra.name,
        text: [t(PRICING_KEYS[extra.pricing] ?? PRICING_KEYS.Fixed, { price: price.format(extra.price) }), extra.description]
          .filter(Boolean)
          .join('\n'),
      })),
    };
  },
  save: async (propertyId, draft) => {
    // One extra at a time, marked once saved: a second approval after a failure does not create the same extra twice.
    for (const extra of draft.extras ?? []) {
      if (extra.saved) continue;
      await ApiClient.put(`${extrasPath(propertyId)}/${NEW_EXTRA}`, {
        name: extra.name,
        description: extra.description,
        price: extra.price,
        pricing: extra.pricing,
        inventory: null,
        cutoffHours: 0,
        duringStay: extra.calendar === 'EarlyCheckIn' ? false : extra.duringStay,
        requiresApproval: true,
        calendar: extra.calendar,
        published: false,
      });
      extra.saved = true;
    }
  },
  invalidate: (propertyId) => [
    ['host-extras', propertyId],
    ['guest-portal-setup', propertyId],
  ],
  noteKey: 'ask.draft.extrasNote',
  savedKey: 'ask.draft.extrasSaved',
};

export const DRAFT_KINDS: Record<DraftKindId, DraftKind> = {
  arrival: guideSection('arrival'),
  house: guideSection('house'),
  departure: guideSection('departure'),
  parking: guideSection('parking'),
  localTips: guideSection('localTips'),
  chatReplies,
  houseRules: propertyText('houseRules', [{ id: 'houseRules' }]),
  listing: propertyText('listing', [
    { id: 'listingTitle', labelKey: 'propertyWizard.photos.listing.headline.label' },
    { id: 'description', labelKey: 'propertyWizard.photos.listing.text.label' },
  ], 'ask.draft.listingNote'),
  extras,
};
