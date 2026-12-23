import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';

import { calendars, emptyHostExtra, looksLikeStayTime, priceModes, type Extra } from './host-extra-model';

const LABEL = 'grid gap-1.5 text-sm font-semibold';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-3.5">
      <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-foreground/65">{title}</legend>
      {children}
    </fieldset>
  );
}

function Choice({ checked, disabled, onChange, children }: { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-6 items-center gap-2.5 text-sm pointer-coarse:min-h-11">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />{children}
    </label>
  );
}

export function HostExtraDialog({ item, catalogPath, onClose, refresh }: {
  item: Extra; catalogPath: string; onClose: () => void; refresh: () => Promise<unknown>;
}) {
  useWizardOpenFlag();
  const { t } = useTranslation();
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
  const busy = save.isPending || translate.isPending;
  const canTranslate = existing && item.name === draft.name && item.description === draft.description;
  const change = (patch: Partial<Extra>) => setDraft({ ...draft, ...patch });
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(existing ? 'portalSetupDialog.editExtra' : 'portalSetupDialog.newExtra')}</DialogTitle>
          <DialogDescription>{t('portalSetupDialog.extraScope')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (!busy) save.mutate(); }}>
          <Section title={t('serviceCatalog.details')}>
            <label className={LABEL}>{t('portalSetupDialog.name')}<Input required maxLength={120} value={draft.name} onChange={(event) => change({ name: event.target.value })} /></label>
            <label className={LABEL}>{t('portalSetupDialog.description')}<Textarea maxLength={2000} value={draft.description} onChange={(event) => change({ description: event.target.value })} /></label>
            {canTranslate && (
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" disabled={busy} onClick={() => translate.mutate()}><Languages aria-hidden="true" className="size-4" />{t('portalSetupDialog.translate')}</Button>
                {(item.hasTranslations || translate.isSuccess) && <span role="status" className="text-xs text-muted-foreground">{t('portalSetupDialog.translated')}</span>}
              </div>
            )}
          </Section>
          <Section title={t('portalSetupDialog.terms')}>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className={LABEL}>{t('portalSetupDialog.price')}<Input required type="number" min="0.50" max="10000" step="0.01" value={draft.price} onChange={(event) => change({ price: event.target.valueAsNumber || 0 })} /></label>
              <label className={LABEL}>{t('portalSetupDialog.basis')}<Select value={draft.pricing} onChange={(event) => change({ pricing: event.target.value as Extra['pricing'] })}>
                {priceModes.map((value) => <option key={value} value={value}>{t(`portalSetupDialog.${value}`)}</option>)}
              </Select></label>
              <label className={LABEL}>{t('portalSetupDialog.inventory')}<Input type="number" min="1" max="10000" value={draft.inventory ?? ''} onChange={(event) => change({ inventory: event.target.valueAsNumber || null })} /></label>
              <label className={LABEL}>{t('portalSetupDialog.cutoff')}<Input required type="number" min="0" max="720" value={draft.cutoffHours} onChange={(event) => change({ cutoffHours: event.target.valueAsNumber || 0 })} /></label>
            </div>
            <label className={LABEL}>{t('portalSetupDialog.calendar')}<Select value={draft.calendar} onChange={(event) => {
              const calendar = event.target.value as Extra['calendar'];
              change({ calendar, duringStay: calendar === 'EarlyCheckIn' ? false : draft.duringStay, defaultTime: calendar === 'None' ? null : draft.defaultTime });
            }}>
              {calendars.map((value) => <option key={value} value={value}>{t(`portalSetupDialog.${value}`)}</option>)}
            </Select></label>
            {flags.bookingFlowAgreedTimes && draft.calendar !== 'None' && (
              <div className="grid gap-1">
                <label className={LABEL}>{t('portalSetupDialog.defaultTime')}<Input type="time" value={draft.defaultTime ?? ''} aria-describedby="host-extra-default-time-hint" onChange={(event) => change({ defaultTime: event.target.value || null })} /></label>
                <span id="host-extra-default-time-hint" className="text-xs text-foreground/70">{t('portalSetupDialog.defaultTimeHint')}</span>
              </div>
            )}
            {looksLikeStayTime(draft) && <p className="text-sm text-warning-foreground" data-testid="host-extra-calendar-hint">{t('portalSetupDialog.calendarHint')}</p>}
            <Choice checked={draft.duringStay} disabled={draft.calendar === 'EarlyCheckIn'} onChange={(duringStay) => change({ duringStay })}>{t('portalSetupDialog.duringStay')}</Choice>
            <Choice checked={draft.requiresApproval} onChange={(requiresApproval) => change({ requiresApproval })}>{t('portalSetupDialog.approval')}</Choice>
          </Section>
          <Section title={t('portalSetupDialog.publication')}>
            <Choice checked={draft.published} onChange={(published) => change({ published })}>{t('portalSetupDialog.publish')}</Choice>
          </Section>
          {(save.isError || translate.isError) && <NoticeBar tone="danger">{t('portalSetupDialog.error')}</NoticeBar>}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending} disabled={busy}>{t('portalSetupDialog.save')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
