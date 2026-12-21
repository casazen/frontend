import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { PortalSetupDialog } from '@/features/guest-portal/portal-setup-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

import { calendars, emptyHostExtra, looksLikeStayTime, priceModes, type Extra } from './host-extra-model';

export function HostExtraDialog({ item, catalogPath, onClose, refresh }: {
  item: Extra; catalogPath: string; onClose: () => void; refresh: () => Promise<unknown>;
}) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const [draft, setDraft] = useState(item);
  const existing = item.id !== emptyHostExtra.id;
  const save = useMutation({
    mutationFn: () => ApiClient.put(`${catalogPath}/${draft.id}`, draft),
    onSuccess: () => { void refresh(); onClose(); },
  });
  const translate = useMutation({
    mutationFn: () => ApiClient.post(`${catalogPath}/${item.id}/translate`),
    onSuccess: () => refresh(),
  });
  const canTranslate = existing && item.name === draft.name && item.description === draft.description;
  return <PortalSetupDialog
    title={t(existing ? 'portalSetupDialog.editExtra' : 'portalSetupDialog.newExtra')}
    description={item.name || t('portalSetupDialog.extraDescription')}
    cover={<ServiceCover name={draft.name} className="size-16 shrink-0 rounded-xl" />}
    steps={[t('serviceCatalog.details'), t('portalSetupDialog.terms'), t('portalSetupDialog.publication')]}
    busy={save.isPending || translate.isPending}
    error={save.isError || translate.isError ? t('portalSetupDialog.error') : undefined}
    onClose={onClose} finishLabel={t('portalSetupDialog.save')} onFinish={() => save.mutate()}>
    {step => <>
      {step === 0 && <>
          <label className="grid gap-1">{t('portalSetupDialog.name')}<Input required maxLength={120} value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label className="grid gap-1">{t('portalSetupDialog.description')}<Textarea maxLength={2000} value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          {canTranslate && <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => translate.mutate()}>{t('portalSetupDialog.translate')}</Button>
            {(item.hasTranslations || translate.isSuccess) && <span role="status">{t('portalSetupDialog.translated')}</span>}
          </div>}
      </>}
      {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1">{t('portalSetupDialog.price')}<Input required type="number" min="0.50" max="10000" step="0.01"
            value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.valueAsNumber || 0 })} /></label>
          <label className="grid gap-1">{t('portalSetupDialog.basis')}<Select value={draft.pricing}
            onChange={(event) => setDraft({ ...draft, pricing: event.target.value as Extra['pricing'] })}>
            {priceModes.map((value) => <option key={value} value={value}>{t(`portalSetupDialog.${value}`)}</option>)}
          </Select></label>
          <label className="grid gap-1">{t('portalSetupDialog.inventory')}<Input type="number" min="1" max="10000" value={draft.inventory ?? ''}
            onChange={(event) => setDraft({ ...draft, inventory: event.target.valueAsNumber || null })} /></label>
          <label className="grid gap-1">{t('portalSetupDialog.cutoff')}<Input required type="number" min="0" max="720" value={draft.cutoffHours}
            onChange={(event) => setDraft({ ...draft, cutoffHours: event.target.valueAsNumber || 0 })} /></label>
          <label className="grid gap-1">{t('portalSetupDialog.calendar')}<Select value={draft.calendar} onChange={(event) => {
            const calendar = event.target.value as Extra['calendar'];
            setDraft({ ...draft, calendar, duringStay: calendar === 'EarlyCheckIn' ? false : draft.duringStay,
              defaultTime: calendar === 'None' ? null : draft.defaultTime });
          }}>
            {calendars.map((value) => <option key={value} value={value}>{t(`portalSetupDialog.${value}`)}</option>)}
          </Select></label>
          {flags.bookingFlowAgreedTimes && draft.calendar !== 'None' && (
            <div className="grid gap-1">
              <label className="grid gap-1">{t('portalSetupDialog.defaultTime')}<Input type="time" value={draft.defaultTime ?? ''}
                aria-describedby="host-extra-default-time-hint"
                onChange={(event) => setDraft({ ...draft, defaultTime: event.target.value || null })} /></label>
              <span id="host-extra-default-time-hint" className="text-xs text-foreground/70">{t('portalSetupDialog.defaultTimeHint')}</span>
            </div>
          )}
          {looksLikeStayTime(draft) && (
            <p className="text-sm text-warning-foreground sm:col-span-2" data-testid="host-extra-calendar-hint">{t('portalSetupDialog.calendarHint')}</p>
          )}
          <div className="grid gap-2">
            <label><input type="checkbox" checked={draft.duringStay} disabled={draft.calendar === 'EarlyCheckIn'}
              onChange={(event) => setDraft({ ...draft, duringStay: event.target.checked })} /> {t('portalSetupDialog.duringStay')}</label>
            <label><input type="checkbox" checked={draft.requiresApproval}
              onChange={(event) => setDraft({ ...draft, requiresApproval: event.target.checked })} /> {t('portalSetupDialog.approval')}</label>
          </div>
      </div>}
      {step === 2 && <>
        <div className="grid gap-1 rounded-xl border bg-muted/40 p-4">
          <strong className="break-words">{draft.name}</strong>
          <span>{t('portalSetupDialog.price')} · {draft.price.toLocaleString(i18n.language)} · {t(`portalSetupDialog.${draft.pricing}`)}</span>
        </div>
            <label><input type="checkbox" checked={draft.published}
              onChange={(event) => setDraft({ ...draft, published: event.target.checked })} /> {t('portalSetupDialog.publish')}</label>
      </>}
    </>}
  </PortalSetupDialog>;
}
