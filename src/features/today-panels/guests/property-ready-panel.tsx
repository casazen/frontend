import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { confirmPropertyReady } from '@/api/compliance.api';
import { Textarea } from '@/components/ui/textarea';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelFacts } from '../panel-parts';

export default function PropertyReadyPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const navigate = useNavigate();
  const action = usePanelAction();
  const [notes, setNotes] = useState('');
  const bookingId = item.bookingId ?? '';
  const cleaning = item.stay?.today?.cleaning;

  const confirm = () => void action.run(async () => {
    await confirmPropertyReady(bookingId, notes.trim() || null);
    return { title: t('panels.guests.ready.done', { property: item.row.property?.name }) };
  });

  return (
    <PanelFrame action={action} submitLabel={t('compliance.checkout.propertyReady.yes')} onSubmit={confirm}
      others={[{ label: t('panels.guests.ready.missing'), onClick: () => navigate(requestInterventionPath(item.propertyId ?? undefined, { bookingId })) }]}>
      <PanelFacts facts={[
        { label: t('panels.guests.ready.after'), value: item.stay?.guestName },
        cleaning && { label: t('panels.guests.ready.cleaning'), value: getServiceRequestStatusLabel(cleaning.status, t) },
      ]} />
      <PanelField label={t('panels.guests.propertyNotes')} optional>
        <Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </PanelField>
    </PanelFrame>
  );
}
