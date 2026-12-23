import { UNRELATED, type Prospect } from './model';

const start = 'Proposta WhatsApp · Design Partner\n';
const end = '\nFine proposta WhatsApp';

// The two delimiters keep staff notes out of the URL, even when notes follow the draft.
export function splitDraft(notes: string) {
  const from = notes.indexOf(start);
  const to = notes.indexOf(end, from + start.length);
  if (from < 0 || to < 0 || notes.indexOf(start, from + 1) !== -1) return { notes, draft: '' };
  return {
    notes: (notes.slice(0, from) + notes.slice(to + end.length)).trim(),
    draft: notes.slice(from + start.length, to).trim(),
  };
}

export function joinDraft(notes: string, draft: string) {
  return draft.trim() ? [notes.trim(), start + draft.trim() + end].filter(Boolean).join('\n\n') : notes;
}

export function canOpenChat(record: Prospect) {
  return !(record.blocked || record.stage === UNRELATED || !/^\+[1-9]\d{7,14}$/.test(record.whatsapp));
}
