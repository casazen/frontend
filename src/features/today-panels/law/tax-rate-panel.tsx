import { useTranslation } from 'react-i18next';
import { MunicipalityRateFields } from '@/features/checkin/wizard/steps/municipality-rate-fields';
import { useMunicipalityRateForm } from '@/features/checkin/wizard/use-municipality-rate-form';
import { getProblemMessage } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

export default function TaxRatePanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const form = useMunicipalityRateForm(item.propertyId ?? '', item.stay?.checkIn ?? todayInRome());
  const { data, isError, error, refetch } = form.rate;
  if (!data) return <PanelFrame loading={!isError} failed={isError && { error: getProblemMessage(error, t), onRetry: () => void refetch() }} />;
  if (data.officialRateInForce) return <PanelFrame><PanelNote>{t('checkin.wizard.tax.rateForm.officialExists')}</PanelNote></PanelFrame>;

  const save = () => void action.run(async () => {
    if (!(await form.submit())) throw new KnownPanelError(t('panels.frame.completeFirst'));
    return { title: t('panels.law.rate.done', { comune: data.city }), body: t('panels.law.rate.doneBody') };
  }, { message: knownPanelMessage, fallback: t('checkin.wizard.tax.rateForm.saveFailed') });

  return (
    <PanelFrame action={action} submitLabel={t('checkin.wizard.tax.rateForm.save')} onSubmit={save}>
      <p className="text-sm text-muted-foreground">{data.city ? t('checkin.wizard.tax.rateForm.introCity', { city: data.city }) : t('checkin.wizard.tax.rateForm.intro')}</p>
      <div data-panel-start><MunicipalityRateFields form={form} /></div>
    </PanelFrame>
  );
}
