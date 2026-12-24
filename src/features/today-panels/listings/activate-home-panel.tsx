import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { knownBlockers, openReminders } from '@/features/compliance/activation-wizard-model';
import { useComplianceActivation, useCompleteComplianceActivation } from '@/features/compliance/use-compliance';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { DocumentUploadDialog } from '@/features/properties/components/document-upload-dialog';
import { SafetyQuickSheet } from '@/features/properties/wizard/safety/safety-quick-sheet';
import { getActivationBlockedProblem } from '@/api/compliance.api';
import { CIN_FORMAT_MESSAGE_KEY, isValidCin, normalizeCin } from '@/lib/cin-format';
import { useUpdatePropertyCin } from '@/queries/use-cin';
import { useProperty, useUpdateProperty } from '@/queries/use-properties';
import type { Property } from '@/types';
import type { ComplianceActivationResult } from '@/types/compliance.types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelNote } from '../panel-parts';

export default function ActivateHomePanel({ item }: { item: WorkItem }) {
  const propertyId = item.propertyId ?? item.row.source?.todo?.propertyId ?? '';
  const property = useProperty(propertyId, { fresh: true });
  const activation = useComplianceActivation(propertyId);
  if (!property.data || !activation.data) {
    return (
      <PanelFrame loading={property.isLoading || activation.isLoading}
        failed={(property.isError || activation.isError) && { onRetry: () => { void property.refetch(); void activation.refetch(); } }} />
    );
  }
  return <ActivateHome property={property.data} activation={activation.data} />;
}

const BASE_FIELDS = ['address', 'city', 'maxGuests', 'nightlyRate'] as const;
type BaseField = (typeof BASE_FIELDS)[number];
const isNumber = (field: BaseField) => field === 'maxGuests' || field === 'nightlyRate';
const isMissing = (property: Property, field: BaseField) => (isNumber(field) ? Number(property[field] ?? 0) <= 0 : String(property[field] ?? '').trim() === '');

function ActivateHome({ property, activation }: { property: Property; activation: ComplianceActivationResult }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const update = useUpdateProperty({ quiet: true });
  const updateCin = useUpdatePropertyCin({ quiet: true });
  const complete = useCompleteComplianceActivation(property.id, { quiet: true });
  const saveSafety = useRef<(() => Promise<boolean>) | null>(null);
  const [asked] = useState(() => BASE_FIELDS.filter((field) => isMissing(property, field)));
  const [values, setValues] = useState<Partial<Record<BaseField, string>>>({});
  const [cin, setCin] = useState(property.cinCode ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const { steps } = activation;
  const isOpen = (id: string) => steps.some((step) => step.id === id && step.status !== 'complete');
  const [asksCin] = useState(isOpen('cin'));
  const [asksSafety] = useState(isOpen('safety'));
  const asksDocuments = isOpen('documents');
  const reminders = openReminders(steps);
  // The country and what else no field of this panel can fix keep the home closed: the page says what to do.
  const elsewhere = knownBlockers(steps).filter((blocker) => blocker.step !== 'cin' && blocker.code !== 'activation_base_data_incomplete');

  const activate = () => void action.run(async () => {
    if (asksCin && !isValidCin(cin)) {
      action.setError(t(CIN_FORMAT_MESSAGE_KEY));
      return;
    }
    const base = asked.filter((field) => isMissing(property, field));
    if (base.length > 0) {
      await update.mutateAsync({ id: property.id, data: Object.fromEntries(base.map((field) => [field, isNumber(field) ? Number(values[field]) : values[field]?.trim()])) });
    }
    if (asksCin && normalizeCin(cin) !== normalizeCin(property.cinCode)) await updateCin.mutateAsync({ propertyId: property.id, cinCode: normalizeCin(cin) });
    if (asksSafety && saveSafety.current && !(await saveSafety.current())) {
      action.setError(t('panels.activate.safetyFirst'));
      return;
    }
    const result = await complete.mutateAsync({ tosAccepted: true, ...(reminders.length > 0 ? { remindersAcknowledged: true } : {}) });
    if (result.complianceStatus !== 'Active') {
      action.setError(t('compliance.activation.blockersRemain'));
      return;
    }
    return { title: t('panels.activate.done', { home: property.name }), body: t('panels.activate.doneBody') };
  }, {
    fallback: t('compliance.activation.completeFailed'),
    message: (error) => getActivationBlockedProblem(error)?.blockers.map((blocker) => blocker.message).filter(Boolean).join(' ') || undefined,
  });

  return (
    <PanelFrame
      action={action}
      title={t('panels.activate.title', { home: property.name })}
      submitLabel={t('panels.activate.submit', { home: property.name })}
      onSubmit={elsewhere.length > 0 ? undefined : activate}
    >
      {elsewhere.length > 0 ? (
        <PanelNote tone="warn">
          {elsewhere.map((blocker) => <p key={`${blocker.step}-${blocker.code}`}>{blocker.message}</p>)}
          <Link to={`/app/short-rent/properties/${property.id}/activation?step=${elsewhere[0].step}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-3">{t('panels.activate.open')}</Link>
        </PanelNote>
      ) : null}
      {asked.map((field) => (
        <Field key={field} label={t(`panels.activate.field.${field}`, { currency: property.currency })}>
          <Input type={isNumber(field) ? 'number' : 'text'} min={isNumber(field) ? 1 : undefined} step={field === 'nightlyRate' ? '0.01' : undefined}
            value={values[field] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))}
            data-panel-needed={(isNumber(field) ? Number(values[field] ?? 0) > 0 : (values[field] ?? '').trim() !== '') ? undefined : ''} />
        </Field>
      ))}
      {asksCin ? (
        <Field label={t('property.cin.dialog.label')} hint={t('panels.cin.hint')}>
          <Input value={cin} onChange={(event) => setCin(event.target.value.toUpperCase())} placeholder={t('property.cin.dialog.placeholder')} spellCheck={false}
            data-panel-needed={cin.trim() === '' ? '' : undefined} />
        </Field>
      ) : null}
      {asksDocuments ? (
        <section className="space-y-2">
          <h3 className="font-semibold">{t('panels.activate.documents')}</h3>
          <p className="text-sm text-muted-foreground">{steps.find((step) => step.id === 'documents')?.message ?? t('compliance.activation.documentsHint')}</p>
          <DocumentUploadDialog propertyId={property.id} country={property.country} />
        </section>
      ) : null}
      {asksSafety ? (
        <section className="space-y-3">
          <h3 className="font-semibold">{t('panels.activate.safety')}</h3>
          <SafetyQuickSheet propertyId={property.id} amenities={property.amenities ?? []} areaSqm={property.areaSqm ?? null} saverRef={saveSafety} />
        </section>
      ) : null}
      {reminders.length > 0 ? (
        <PanelCheck needed={!confirmed} name="activation-reminders" value="reminders" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)}
          title={t('compliance.activation.remindersAccept')} />
      ) : null}
      <PanelCheck needed={!accepted} name="activation-tos" value="tos" checked={accepted} onChange={(event) => setAccepted(event.target.checked)}
        title={t('compliance.activation.tosAccept')} description={t('panels.activate.visible')} />
    </PanelFrame>
  );
}
