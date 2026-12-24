import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useComplianceActivation } from '@/features/compliance/use-compliance';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { CIN_FORMAT_MESSAGE_KEY, isValidCin, normalizeCin } from '@/lib/cin-format';
import { useUpdatePropertyCin } from '@/queries/use-cin';
import { useProperty } from '@/queries/use-properties';
import type { Property } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';

export default function HomeCinPanel({ item }: { item: WorkItem }) {
  const query = useProperty(item.propertyId ?? item.row.source?.todo?.propertyId ?? '', { fresh: true });
  return query.data
    ? <HomeCin property={query.data} />
    : <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

function HomeCin({ property }: { property: Property }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const update = useUpdatePropertyCin({ quiet: true });
  const guidance = useComplianceActivation(property.id).data?.steps.find((step) => step.id === 'cin')?.linkUrl;
  const [cin, setCin] = useState(property.cinCode ?? '');
  const valid = isValidCin(cin);

  const save = () => void action.run(async () => {
    if (!valid) {
      action.setError(t(CIN_FORMAT_MESSAGE_KEY));
      return;
    }
    await update.mutateAsync({ propertyId: property.id, cinCode: normalizeCin(cin) });
    return { title: t('panels.cin.done', { home: property.name }), body: t('panels.cin.doneBody') };
  }, { fallback: t('toast.cinCodeUpdateFailed') });

  return (
    <PanelFrame
      action={action}
      title={t('panels.cin.title', { home: property.name })}
      subtitle={property.city}
      submitLabel={t('panels.cin.submit')}
      onSubmit={save}
      links={guidance ? (
        <a href={guidance} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-text underline underline-offset-3">
          {t('panels.cin.how')}<ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      ) : null}
    >
      <Field label={t('property.cin.dialog.label')} hint={t('panels.cin.hint')} error={cin.trim() !== '' && !valid && cin === property.cinCode ? t(CIN_FORMAT_MESSAGE_KEY) : undefined}>
        <Input value={cin} onChange={(event) => setCin(event.target.value.toUpperCase())} placeholder={t('property.cin.dialog.placeholder')} autoCapitalize="characters" autoComplete="off" spellCheck={false}
          data-panel-needed={cin.trim() === '' || (!valid && cin === property.cinCode) ? '' : undefined} />
      </Field>
    </PanelFrame>
  );
}
