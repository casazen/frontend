import { Clock, DoorOpen, House, KeyRound, LogIn, LogOut, MapPin, Phone, SquareParking, Wifi, type LucideIcon } from 'lucide-react';
import { guideSteps } from './guide-steps';
import type { GuideBlock, GuideMedia, guideFields, HouseGuide } from './house-guide-fields';

export type GuideField = (typeof guideFields)[number];

const icons: Record<GuideField, LucideIcon> = { arrival: LogIn, checkInHours: Clock, house: House, departure: LogOut, checkOutHours: DoorOpen, parking: SquareParking, contacts: Phone, localTips: MapPin, access: KeyRound, wifi: Wifi };

const GUEST_ORDER: readonly GuideField[] = ['arrival', 'access', 'wifi', 'parking', 'checkInHours', 'house', 'departure', 'checkOutHours', 'contacts', 'localTips'];

const OPEN_FIRST: ReadonlySet<GuideField> = new Set<GuideField>(['arrival', 'access', 'wifi']);

const STEP_FIELDS: ReadonlySet<GuideField> = new Set<GuideField>(['arrival', 'access']);

export interface GuideSectionView {
  id: string;
  label: string;
  value: string;
  Icon: LucideIcon;
  open: boolean;
  steps: string[];
  media: GuideMedia[];
  blocks?: GuideBlock[];
}

export function guideSections(guide: HouseGuide | null | undefined, title: (field: GuideField) => string): GuideSectionView[] {
  const sections = [
    ...GUEST_ORDER.map((id) => ({ id, label: title(id), value: guide?.[id], Icon: icons[id], open: OPEN_FIRST.has(id), stepped: STEP_FIELDS.has(id) })),
    ...(guide?.content?.sections ?? []).map(({ id, title, text }) => ({ id, label: title, value: text, Icon: House, open: false, stepped: false })),
  ];
  return sections.flatMap(({ id, label, value, Icon, open, stepped }) => {
    const media = guide?.content?.media.filter((item) => item.section === id) ?? [];
    const blocks = guide?.content?.layout?.[id];
    if (!value?.trim() && media.length === 0 && !blocks?.some(block => block.runs.some(run => run.src))) return [];
    return [{ id, label, value: value ?? '', Icon, open, steps: stepped && value ? guideSteps(value) : [], media, blocks }];
  });
}
