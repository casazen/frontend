import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { exclusion, type Prospect } from './model';

function introduction(p: Prospect) {
  const partner = p.priority.startsWith('1 • Pilota');
  if (p.supplier)
    return `Buongiorno, vi scrivo da CasaZen. Stiamo cercando fornitori per le case vacanza nella zona di ${p.area}. Vi interessa una breve demo per vedere come ricevere e gestire le richieste di intervento?`;
  if (partner)
    return `Buongiorno, vi scrivo da CasaZen. Vorremmo invitare ${p.name} a diventare Design Partner e aiutarci a decidere come migliorare il coordinamento tra gestori e fornitori. Vi va di partire da una demo di 15 minuti su un cambio ospite?`;
  if (p.language === 'FR')
    return `Bonjour, je vous contacte de la part de CasaZen. Est-ce que votre équipe chez ${p.name} aurait 15 minutes pour une démonstration ? Je vous montrerai comment suivre le ménage et les interventions avant l’arrivée des voyageurs.`;
  if (p.language === 'DE')
    return `Guten Tag, ich melde mich von CasaZen. Hätte Ihr Team bei ${p.name} Interesse an einer 15-minütigen Demo? Ich zeige Ihnen, wie Sie vor der Anreise sehen, ob Reinigung und Reparaturen abgeschlossen sind.`;
  if (p.language === 'Verificare' && p.country === 'CH')
    return `Hello, I’m reaching out from CasaZen. Would the team at ${p.name} be interested in a 15-minute demo of how to track cleaning and repairs before guests arrive?`;
  return `Buongiorno, vi scrivo da CasaZen. Al team di ${p.name} interesserebbe una demo di 15 minuti? Vi mostrerei come verificare in un’unica schermata se pulizie e interventi sono conclusi prima del check-in.`;
}

export function WhatsAppChat({ record }: { record: Prospect }) {
  const { t } = useTranslation();
  const [message, change] = useState(() => introduction(record));
  if (exclusion(record, 'whatsapp') || !/^\+[1-9]\d{6,14}$/.test(record.whatsapp)) return null;
  const url = `https://wa.me/${record.whatsapp.slice(1)}?text=${encodeURIComponent(message.trim())}`;
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-semibold">WhatsApp · {record.whatsapp}</summary>
      <label className="my-3 block">
        {t('supplierCrm.chatHint')}
        <Textarea rows={5} maxLength={1000} value={message} onChange={(e) => change(e.target.value)} />
      </label>
      {message.trim() && (
        <Button asChild variant="outline">
          <a href={url} target="_blank" rel="noopener noreferrer">{t('supplierCrm.chat')}</a>
        </Button>
      )}
    </details>
  );
}
