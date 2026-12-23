import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  DATA_COMPLETENESS_VALUES,
  IMU_RATE_KINDS,
  ltrReferenceDataApi,
  type AdminImuChannel,
  type ImuRateKind,
  type UpdateImuChannelInput,
} from '@/api/ltr-reference-data.api';
import { getProblemMessage } from '@/lib/api-errors';
import type { DataCompleteness } from '@/types';
import { LtrAuditTrail } from './ltr-audit-trail';
import { LTR_IMU_CHANNELS_KEY, ltrAuditKey } from '../lib/ltr-query-keys';

type TextField = 'recipientOffice' | 'email' | 'pec' | 'postalAddress' | 'sourceUrl' | 'rateSourceUrl';
type NumberField = 'ratePercent' | 'effectiveRatePercent' | 'rateYear';

const TEXT_FIELDS: { key: TextField; type: string }[] = [
  { key: 'recipientOffice', type: 'text' },
  { key: 'email', type: 'email' },
  { key: 'pec', type: 'email' },
  { key: 'postalAddress', type: 'text' },
  { key: 'sourceUrl', type: 'url' },
  { key: 'rateSourceUrl', type: 'url' },
];

const NUMBER_FIELDS: NumberField[] = ['ratePercent', 'effectiveRatePercent', 'rateYear'];

function toInput(channel: AdminImuChannel): UpdateImuChannelInput {
  return {
    recipientOffice: channel.recipientOffice,
    email: channel.email,
    pec: channel.pec,
    postalAddress: channel.postalAddress,
    instructions: channel.instructions,
    ratePercent: channel.ratePercent,
    effectiveRatePercent: channel.effectiveRatePercent,
    rateYear: channel.rateYear,
    rateKind: channel.rateKind,
    rateNotes: channel.rateNotes,
    rateSourceUrl: channel.rateSourceUrl,
    sourceUrl: channel.sourceUrl,
    dataCompleteness: channel.dataCompleteness,
  };
}

const blankToNull = (value: string | null) => (value == null || value.trim() === '' ? null : value.trim());

export function LtrImuChannelDialog({ channel, onClose }: { channel: AdminImuChannel; onClose: () => void }) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<UpdateImuChannelInput>(() => toInput(channel));

  const save = useMutation({
    mutationFn: (input: UpdateImuChannelInput) => ltrReferenceDataApi.updateImuChannel(channel.id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LTR_IMU_CHANNELS_KEY });
      void queryClient.invalidateQueries({ queryKey: ltrAuditKey(channel.id) });
      toast.success(t('ltrReferenceData.toast.saved'));
      onClose();
    },
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('ltrReferenceData.toast.saveFailed')),
  });

  const set = <K extends keyof UpdateImuChannelInput>(key: K, value: UpdateImuChannelInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({
      ...form,
      recipientOffice: form.recipientOffice.trim(),
      email: blankToNull(form.email),
      pec: blankToNull(form.pec),
      postalAddress: blankToNull(form.postalAddress),
      instructions: blankToNull(form.instructions),
      rateNotes: blankToNull(form.rateNotes),
      sourceUrl: blankToNull(form.sourceUrl),
      rateSourceUrl: blankToNull(form.rateSourceUrl),
    });
  };

  return (
    <ListPanel open onOpenChange={(open) => !open && onClose()} testId="ltr-imu-panel"
      eyebrow={t('ltrReferenceData.imu.editTitle')} title={channel.comune} description={t('ltrReferenceData.imu.editDescription')}
      footer={<>
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={onClose}>{t('ltrReferenceData.cancel')}</Button>
        <Button type="submit" form={formId} size="sm" variant="ink" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={form.recipientOffice.trim() === ''} loading={save.isPending}>{t('ltrReferenceData.save')}</Button>
      </>}>
      <div className="space-y-5">
        <form id={formId} className="grid gap-3.5 md:grid-cols-2" onSubmit={handleSubmit}>
          {TEXT_FIELDS.map(({ key, type }) => (
            <Field key={key} label={t(`ltrReferenceData.imu.fields.${key}`)}>
              <Input id={`imu-${key}`} type={type} className="min-h-11" value={form[key] ?? ''} required={key === 'recipientOffice'}
                maxLength={key === 'sourceUrl' || key === 'rateSourceUrl' ? 500 : 300} onChange={(e) => set(key, e.target.value)} />
            </Field>
          ))}
          {NUMBER_FIELDS.map((key) => (
            <Field key={key} label={t(`ltrReferenceData.imu.fields.${key}`)}>
              <Input id={`imu-${key}`} type="number" min={0} step={key === 'rateYear' ? 1 : 0.001} className="min-h-11" value={form[key] == null ? '' : String(form[key])}
                onChange={(e) => set(key, e.target.value === '' ? null : Number(e.target.value))} />
            </Field>
          ))}
          <Field label={t('ltrReferenceData.imu.fields.rateKind')}>
            <Select id="imu-rateKind" className="min-h-11" value={form.rateKind ?? ''} onChange={(e) => set('rateKind', e.target.value === '' ? null : (e.target.value as ImuRateKind))}>
              <option value="">{t('ltrReferenceData.imu.rateKind.none')}</option>
              {IMU_RATE_KINDS.map((kind) => <option key={kind} value={kind}>{t(`ltrReferenceData.imu.rateKind.${kind}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('ltrReferenceData.fields.dataCompleteness')} className="md:col-span-2">
            <Select id="imu-completeness" className="min-h-11" value={form.dataCompleteness} onChange={(e) => set('dataCompleteness', e.target.value as DataCompleteness)}>
              {DATA_COMPLETENESS_VALUES.map((value) => <option key={value} value={value}>{t(`ltrReferenceData.completeness.${value}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('ltrReferenceData.imu.fields.instructions')} className="md:col-span-2">
            <Textarea id="imu-instructions" value={form.instructions ?? ''} maxLength={2000} onChange={(e) => set('instructions', e.target.value)} />
          </Field>
          <Field label={t('ltrReferenceData.imu.fields.rateNotes')} className="md:col-span-2">
            <Textarea id="imu-rateNotes" value={form.rateNotes ?? ''} maxLength={1000} onChange={(e) => set('rateNotes', e.target.value)} />
          </Field>
        </form>
        <LtrAuditTrail entityId={channel.id} />
      </div>
    </ListPanel>
  );
}
