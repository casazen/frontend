import { Ban, CalendarCheck, Check, CircleDashed, CircleHelp, Clock, Handshake, Send, TriangleAlert, UserCheck, UserPlus, type LucideIcon } from 'lucide-react';
import type { TFunction } from 'i18next';
import type { StatusTone } from '@/lib/status-dictionary';

export const endpoint = '/admin/staff-crm';
export const MAX_RECIPIENTS = 500;
/** The stage that closes every channel, as the server stores it. */
export const UNRELATED = 'Non pertinente';

type Look = { tone: StatusTone; icon: LucideIcon };
export type Stage = Look & { value: string; key: string };

// `value` is what the server stores; `key` is the name the person reads.
const first: Stage[] = [
  { value: 'Da qualificare', key: 'toQualify', tone: 'neutral', icon: CircleDashed },
  { value: 'Qualificata', key: 'qualified', tone: 'info', icon: UserCheck },
  { value: 'Contattata', key: 'contacted', tone: 'info', icon: Send },
];
const last: Stage = { value: UNRELATED, key: 'unrelated', tone: 'neutral', icon: Ban };
export const stages: Stage[] = [
  ...first,
  { value: 'Demo fissata', key: 'demo', tone: 'warning', icon: CalendarCheck },
  { value: 'Cliente', key: 'customer', tone: 'success', icon: Check },
  last,
];
export const supplierStages: Stage[] = [
  ...first,
  { value: 'Interessata', key: 'interested', tone: 'warning', icon: Handshake },
  { value: 'Partner', key: 'joined', tone: 'success', icon: Check },
  last,
];
export const stagesOf = (supplier: boolean) => (supplier ? supplierStages : stages);
export function stageText(value: string, t: TFunction): string {
  const stage = [...stages, ...supplierStages].find((item) => item.value === value);
  return stage ? t(`staffCrm.stage.${stage.key}`) : value;
}

export const initial = {
  id: '',
  supplier: false,
  comuneCode: '',
  name: '',
  country: 'IT',
  area: '',
  email: '',
  phone: '',
  whatsapp: '',
  source: '',
  segment: '',
  priority: '',
  role: '',
  approach: '',
  script: '',
  draft: '',
  subject: '',
  language: '',
  notes: '',
  stage: stages[0].value,
  next: '',
  emailProof: '',
  whatsappProof: '',
  callProof: '',
  blocked: false,
  revision: 0,
  contact: '',
};
export type Prospect = typeof initial;
export type Channel = 'invite' | 'email' | 'whatsapp';
export type Activity = {
  id: string;
  prospect: string;
  channel: string;
  subject: string;
  state: string;
  batch: string;
  date: string;
};
export type InvitationStatus = 'none' | 'pending' | 'joined' | 'expired' | 'revoked';
export type Invitation = { prospect: string; status: string; expires: string };
export type Snapshot = {
  prospects: Prospect[];
  history: Activity[];
  categories?: string[];
  invite?: boolean;
  invitations?: Invitation[];
  email: boolean;
  whatsapp: boolean;
  templateText: string;
  language: string;
  template: string;
};

export type Exclusion = '' | 'place' | 'excluded' | 'noContact' | 'noProof' | 'noArea' | 'active';
export function exclusion(p: Prospect, c: Channel | 'call'): Exclusion {
  if (c === 'invite') {
    return exclusion(p, 'email') || (!p.supplier || p.country !== 'IT' || !p.comuneCode || !p.segment ? 'place' : '');
  }
  if (p.blocked || p.stage === UNRELATED) return 'excluded';
  if (!(c === 'call' ? p.phone : p[c])) return 'noContact';
  if (!p[`${c}Proof`].trim()) return 'noProof';
  if (c === 'whatsapp' && !p.area.trim()) return 'noArea';
  return '';
}

export const personalize = (s: string, p: Prospect) =>
  s.replace(/\{(azienda|zona|referente)\}/g, (_, k) =>
    k === 'azienda' ? p.name : k === 'zona' ? p.area : p.contact,
  );

export const isPending = (state: string) => ['queued', 'sending'].includes(state);

export const INVITATION_LOOK: Record<InvitationStatus, Look> = {
  none: { tone: 'neutral', icon: UserPlus },
  pending: { tone: 'warning', icon: Clock },
  joined: { tone: 'success', icon: Check },
  expired: { tone: 'danger', icon: TriangleAlert },
  revoked: { tone: 'neutral', icon: Ban },
};

export const ACTIVITY_LOOK: Record<string, Look> = {
  created: { tone: 'success', icon: Check },
  duplicate: { tone: 'neutral', icon: Ban },
  saved: { tone: 'neutral', icon: Check },
  queued: { tone: 'info', icon: Clock },
  sending: { tone: 'info', icon: Send },
  accepted: { tone: 'success', icon: Check },
  unknown: { tone: 'warning', icon: CircleHelp },
  excluded: { tone: 'neutral', icon: Ban },
  cancelled: { tone: 'neutral', icon: Ban },
  failed: { tone: 'danger', icon: TriangleAlert },
};

export function categoryText(p: Pick<Prospect, 'supplier' | 'segment'>, t: TFunction): string {
  return p.supplier && p.segment ? t(`serviceRequest.categories.${p.segment}`, { defaultValue: p.segment }) : p.segment;
}
