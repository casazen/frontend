export const endpoint = '/admin/staff-crm';
export const stages = [
  'Da qualificare',
  'Qualificata',
  'Contattata',
  'Demo fissata',
  'Cliente',
  'Non pertinente',
];
export const supplierStages = [
  'Da qualificare',
  'Qualificata',
  'Contattata',
  'Interessata',
  'Partner',
  'Non pertinente',
];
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
  stage: stages[0],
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
export type Snapshot = {
  prospects: Prospect[];
  history: Activity[];
  categories?: string[];
  invite?: boolean;
  invitations?: { prospect: string; status: string; expires: string }[];
  email: boolean;
  whatsapp: boolean;
  templateText: string;
  language: string;
  template: string;
};
export function exclusion(p: Prospect, c: Channel | 'call'): string {
  if (c === 'invite')
    return (
      exclusion(p, 'email') ||
      (!p.supplier || p.country !== 'IT' || !p.comuneCode || !p.segment
        ? 'Comune italiano e categoria richiesti'
        : '')
    );
  if (p.blocked || p.stage === 'Non pertinente') return 'Contatto escluso';
  if (!(c === 'call' ? p.phone : p[c])) return 'Recapito assente';
  if (!p[`${c}Proof`].trim()) return 'Verifica mancante';
  if (c === 'whatsapp' && !p.area.trim()) return 'Zona mancante';
  return '';
}
export const personalize = (s: string, p: Prospect) =>
  s.replace(/\{(azienda|zona|referente)\}/g, (_, k) =>
    k === 'azienda' ? p.name : k === 'zona' ? p.area : p.contact,
  );
export const selectClass = 'min-h-10 max-w-full rounded-lg border bg-background px-3 py-2 text-sm';
export const states: Record<string, string> = {
  created: 'Invito creato',
  duplicate: 'Invito attivo o email già registrata',
  saved: 'Scheda aggiornata',
  queued: 'In coda',
  sending: 'In corso',
  accepted: 'Accettato dal provider',
  unknown: 'Esito da verificare',
  excluded: 'Escluso',
  cancelled: 'Annullato',
  failed: 'Errore',
};
