import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { propertyPreparationApi, type PreparationRow } from '@/api/property-activation.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';

export function PreparationSelectionForm({ row }: { row: PreparationRow }) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const group = useId();
  const [expanded, setExpanded] = useState(false);
  const [choice, setChoice] = useState('');
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState('');
  const isRoom = !!row.accommodationId;
  const options = useQuery({
    queryKey: ['preparation-options', row.batchId, row.id, row.accommodationId],
    queryFn: () => propertyPreparationApi.options(row.batchId, row.id),
    enabled: expanded,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (id: string) => isRoom ? propertyPreparationApi.selectRoom(row.batchId, row.id, id)
      : propertyPreparationApi.reconcile(row.batchId, row.id, id),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['property-preparation'] }),
  });
  const selected = manual ? typed.trim() : options.data?.items.find(item => item.id === choice)?.id;
  const error = save.error ?? options.error;
  const errorCode = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  // An older backend still answers with the old name of the same refusal.
  const errorMessage = errorCode === 'cm_auth_failed' || errorCode === 'octorate_auth_failed'
    ? t('activationStaff.reasons.cm_auth_failed')
    : getProblemMessage(error, t) ?? t('preparationChoice.failed');
  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" className="min-h-11" aria-expanded={expanded} aria-controls={expanded ? group : undefined}
        onClick={() => setExpanded(value => !value)}>
        {t(isRoom ? 'preparationChoice.openRooms' : 'preparationChoice.openStructures')}
      </Button>
      {expanded && <form id={group} className="space-y-2" onSubmit={event => {
        event.preventDefault();
        if (selected && !save.isPending) save.mutate(selected);
      }}>
        {options.isFetching && <p role="status">{t('preparationChoice.loading')}</p>}
        {options.data && <fieldset disabled={save.isPending} className="space-y-2">
          <legend className="font-medium">{t(isRoom ? 'preparationChoice.chooseRoom' : 'preparationChoice.chooseStructure', { name: row.propertyName })}</legend>
          <p className="text-sm">{[options.data.address, options.data.city].filter(Boolean).join(', ')}</p>
          {options.data.items.length === 0 && <p>{t(isRoom ? 'preparationChoice.noRoom' : 'preparationChoice.noStructure')}</p>}
          {options.data.items.map(item => <label key={item.id} className="flex min-h-11 items-center gap-2">
            <input type="radio" name={group} checked={!manual && choice === item.id}
              onChange={() => { setManual(false); setChoice(item.id); save.reset(); }} />
            <span className="min-w-0 break-words">{[item.name, item.address, item.city, t('preparationChoice.id', { id: item.id })].filter(Boolean).join(' · ')}</span>
          </label>)}
        </fieldset>}
        {!isRoom && <div>
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={group} disabled={save.isPending} checked={manual} onChange={() => { setManual(true); save.reset(); }} />
            {t('preparationChoice.manual')}
          </label>
          {manual && <label className="block max-w-sm">
            {t('activationStaff.externalId')}
            <Input value={typed} maxLength={64} disabled={save.isPending} onChange={event => { setTyped(event.target.value); save.reset(); }} />
          </label>}
        </div>}
        <Button type="submit" variant="outline" className="min-h-11" loading={save.isPending} disabled={!selected || save.isPending || save.isSuccess}>
          {t(isRoom ? 'preparationChoice.confirmRoom' : 'preparationChoice.confirmStructure')}
        </Button>
        {!!error && <div role="alert">
          <p>{errorMessage}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => {
            setChoice(''); save.reset(); void options.refetch();
          }}>{t('preparationChoice.retry')}</Button>
        </div>}
        {save.isSuccess && <p role="status">{t('preparationChoice.saved')}</p>}
      </form>}
    </div>
  );
}
