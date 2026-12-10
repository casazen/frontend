import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUpdateProperty } from '@/queries/use-properties';
import type { PropertyDetailDto } from '@/types';

export function PropertyCapacityForm({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const update = useUpdateProperty();
  const [bedrooms, setBedrooms] = useState<string>();
  const [guests, setGuests] = useState<string>();
  const reset = () => { setBedrooms(undefined); setGuests(undefined); };
  const changed = bedrooms !== undefined || guests !== undefined;
  return <form className="space-y-4 rounded-2xl border bg-card p-5" onSubmit={event => {
    event.preventDefault();
    if (!canWrite || !changed || update.isPending) return;
    update.mutate({ id: property.id, data: {
      ...(bedrooms !== undefined && { bedrooms: Number(bedrooms) }),
      ...(guests !== undefined && { maxGuests: Number(guests) }),
    } }, { onSuccess: reset });
  }}>
    <h2 className="font-semibold">{t('accountSettings.portals.capacity')}</h2>
    <fieldset disabled={!canWrite || update.isPending} className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">{t('property.form.bedrooms')}
        <Input type="number" min={0} max={100} required value={bedrooms ?? property.bedrooms} onChange={e => setBedrooms(e.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">{t('property.form.maxGuests')}
        <Input type="number" min={1} max={100} required value={guests ?? property.maxGuests} onChange={e => setGuests(e.target.value)} />
      </label>
    </fieldset>
    {canWrite && <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" disabled={!changed || update.isPending} onClick={reset}>{t('common.cancel')}</Button>
      <Button type="submit" disabled={!changed || update.isPending}>{t('accountSettings.portals.saveCapacity')}</Button>
    </div>}
  </form>;
}
