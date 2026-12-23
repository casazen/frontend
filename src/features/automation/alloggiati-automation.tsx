import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { withGuide } from '@/features/guided-path/guides';
import { useProperties } from '@/queries/use-properties';
import { Actions, Flow, type AutomationStepProps } from './automation-parts';
import { SENDER_PATH } from './use-automation-offers';

export function AlloggiatiAutomation({ propertyId, onBack, onClose }: AutomationStepProps & { propertyId?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const properties = useProperties({ mode: 'short' });
  const list = Array.isArray(properties.data) ? properties.data : [];
  const [chosen, setChosen] = useState(propertyId ?? '');
  const property = chosen || (list.length === 1 ? list[0].id : '');
  return (
    <>
      <Flow
        withoutAi
        when={t('automation.alloggiati.when')}
        onlyLabel={t('automation.flow.where')}
        only={(
          <Select id={id} aria-label={t('automation.alloggiati.choose')} value={property} onChange={(event) => setChosen(event.target.value)} data-testid="automation-property">
            <option value="">{t('automation.alloggiati.choose')}</option>
            {list.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        )}
        does={t('automation.alloggiati.does')}
        fail={t('automation.alloggiati.fail')}
      />
      <p className="mt-5 text-sm text-muted-foreground">{t('automation.alloggiati.note')}</p>
      <Actions>
        <Button type="button" variant="outline" onClick={onBack ?? onClose}>{t(onBack ? 'automation.back' : 'automation.cancel')}</Button>
        {property ? (
          <Button asChild data-testid="automation-next">
            <Link to={withGuide(`${SENDER_PATH}?${new URLSearchParams({ property })}`, 'policeSender')} onClick={onClose}>{t('automation.alloggiati.go')}</Link>
          </Button>
        ) : <Button type="button" disabled>{t('automation.alloggiati.go')}</Button>}
      </Actions>
    </>
  );
}
