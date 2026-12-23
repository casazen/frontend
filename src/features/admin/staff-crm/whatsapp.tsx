import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { Textarea } from '@/components/ui/textarea';
import { type Prospect } from './model';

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
    <div className="flex max-w-64 flex-col items-start gap-1">
      <WhatsAppButton phone={record.whatsapp} message={text} size="sm" testId="staff-crm-whatsapp" />
      {!record.whatsappProof.trim() && (
        <span className="whitespace-normal text-xs text-muted-foreground">{t('supplierCrm.needProof')}</span>
      )}
    </div>
  );
}

export function WhatsAppChat({ record, onEdit, disabled }: {
  record: Prospect; onEdit?: (text: string) => void; disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [message, change] = useState(() => splitDraft(record.notes).draft || introduction(record));
  if (record.blocked || record.stage === 'Non pertinente') return null;
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <label className="block font-semibold">
        WhatsApp · {record.whatsapp || t('supplierCrm.noNumber')}
        <Textarea className="mt-2 font-normal" rows={6} maxLength={1000} value={message}
          onChange={(e) => { change(e.target.value); onEdit?.(e.target.value); }} />
      </label>
      <p className="text-sm text-muted-foreground">
        {disabled ? t('supplierCrm.saveFirst') : !record.whatsapp ? t('supplierCrm.needNumber')
          : t('supplierCrm.chatHint')}
      </p>
      {!disabled && <WhatsAppLink record={record} message={message} />}
    </section>
  );
}
