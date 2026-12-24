import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { questuraCredentialsApi } from '@/api/questura-credentials.api';
import { QuesturaCredentialsFields } from '@/features/properties/components/questura-credentials-fields';
import { EMPTY_QUESTURA_CREDENTIALS, validateQuesturaCredentials, type QuesturaCredentialsErrors } from '@/features/properties/components/questura-credentials-form';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

export default function CredentialsPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const propertyId = item.propertyId ?? '';
  const [values, setValues] = useState(EMPTY_QUESTURA_CREDENTIALS);
  const [errors, setErrors] = useState<QuesturaCredentialsErrors>({});

  const save = () => void action.run(async () => {
    const found = validateQuesturaCredentials(values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`questura-${first}`)?.focus();
      throw new KnownPanelError(t('panels.frame.completeFirst'));
    }
    await questuraCredentialsApi.set(propertyId, values);
    const { outcome } = await questuraCredentialsApi.verify(propertyId);
    if (outcome === 'Refused' || outcome === 'Unreachable') throw new KnownPanelError(t(`panels.law.credentials.${outcome}`));
    return { title: t(outcome === 'Verified' ? 'panels.law.credentials.verified' : 'panels.law.credentials.saved'), body: t(`panels.law.credentials.${outcome}Body`) };
  }, { message: knownPanelMessage });

  return (
    <PanelFrame action={action} submitLabel={t('panels.law.credentials.submit')} onSubmit={save}>
      <div data-panel-needed={Object.values(values).every(Boolean) ? undefined : ''}>
        <QuesturaCredentialsFields values={values} errors={errors} onChange={(field, value) => { setValues((current) => ({ ...current, [field]: value })); setErrors((current) => ({ ...current, [field]: undefined })); }} />
      </div>
      <p className="text-sm text-muted-foreground">{t('panels.law.credentials.where')}</p>
      <PanelNote>{t('panels.law.credentials.test')}</PanelNote>
    </PanelFrame>
  );
}
