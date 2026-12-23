import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { UNRELATED, type Prospect } from './model';

import { splitDraft, canOpenChat } from './chat-draft';

function introduction(p: Prospect) {
  const name = p.name.split(' • ')[0];
  if (p.language === 'FR')
    return `Bonjour, nous sommes l’équipe de CasaZen, une plateforme de gestion de locations de vacances. Nous aimerions inviter ${name} à devenir Design Partner pour améliorer la coordination des prestations. Une courte démonstration vous intéresserait-elle ?`;
  if (p.language === 'DE')
    return `Guten Tag, wir sind das Team von CasaZen, einer Plattform für die Verwaltung von Ferienwohnungen. Wir möchten ${name} als Design Partner einladen. Wäre eine kurze Demo für Sie interessant?`;
  if (p.language === 'EN' || p.draft.startsWith('Hello,'))
    return `Hello, we’re the team behind CasaZen, a platform for managing holiday rentals. We’d love to invite ${name} to be a Design Partner. Would a short demo be of interest?`;
  const topic = p.supplier ? 'le richieste dei gestori ai fornitori' : 'i cambi ospite';
  return `Buongiorno, siamo il team di CasaZen, una piattaforma per la gestione delle case vacanza. Ci piacerebbe coinvolgere ${name} come Design Partner per capire come semplificare ${topic}. Se l’idea vi incuriosisce, vi farebbe piacere vedere una breve demo?`;
}

// Opening an editable chat never submits a campaign or grants channel permission.
export function WhatsAppLink({ record, message }: { record: Prospect; message?: string }) {
  const { t } = useTranslation();
  if (!canOpenChat(record)) return null;
  const text = (message ?? (splitDraft(record.notes).draft || introduction(record))).trim();
  if (!text) return null;
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <WhatsAppButton phone={record.whatsapp} message={text} size="sm" testId="staff-crm-whatsapp" />
      {!record.whatsappProof.trim() && (
        <span className="text-xs text-warning-foreground">{t('staffCrm.chat.needProof')}</span>
      )}
    </div>
  );
}

export function WhatsAppChat({ record, onEdit, disabled }: {
  record: Prospect; onEdit?: (text: string) => void; disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [message, change] = useState(() => splitDraft(record.notes).draft || introduction(record));
  if (record.blocked || record.stage === UNRELATED) return null;
  return (
    <section className="space-y-2.5 rounded-lg border px-3.5 py-3">
      <Field
        label={t('staffCrm.chat.title', { phone: record.whatsapp || t('staffCrm.chat.noNumber') })}
        hint={t(disabled ? 'staffCrm.chat.saveFirst' : record.whatsapp ? 'staffCrm.chat.hint' : 'staffCrm.chat.needNumber')}
      >
        <Textarea rows={5} maxLength={1000} value={message}
          onChange={(e) => { change(e.target.value); onEdit?.(e.target.value); }} />
      </Field>
      {!disabled && <WhatsAppLink record={record} message={message} />}
    </section>
  );
}
