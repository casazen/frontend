import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertyActivationApi, type ImportFinding, type PropertyImportReview } from '@/api/property-activation.api';
import { Button } from '@/components/ui/button';
import { Dropzone } from '@/components/ui/dropzone';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { propertyEditPath } from '@/features/properties/properties-paths';
import { CIN_FORMAT_MESSAGE_KEY, isValidCin, normalizeCin } from '@/lib/cin-format';
import { LISTING_DESCRIPTION_MAX, textDraftsFromProfile } from '@/lib/listing-texts';
import { formatCurrency } from '@/lib/utils';
import { useUpdatePropertyCin } from '@/queries/use-cin';
import { useProperty, useUpdateProperty } from '@/queries/use-properties';
import { useUploadPropertyPhotos } from '@/queries/use-property-photos';
import { useSaveListingTexts, useSiteProfile } from '@/queries/use-site-profile';
import type { Property, SiteProfile } from '@/types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import ActivateHomePanel from './activate-home-panel';

const reviewKey = (propertyId: string) => ['property-import-review', propertyId] as const;
const FILLABLE: readonly string[] = ['descriptionIt', 'descriptionEn', 'beds', 'maxGuests', 'cin', 'photos', 'nightlyRate'];
const NUMBERS: readonly string[] = ['beds', 'maxGuests', 'nightlyRate'];
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ImportedHomePanel({ item }: { item: WorkItem }) {
  const propertyId = item.propertyId ?? '';
  const review = useQuery({ queryKey: reviewKey(propertyId), queryFn: async () => (await propertyActivationApi.review(propertyId)) || null, refetchOnMount: 'always' });
  const property = useProperty(propertyId, { fresh: true });
  const profile = useSiteProfile(propertyId, { fresh: true });
  const queries = [review, property, profile];
  if (review.data === undefined || !property.data || !profile.data) {
    return <PanelFrame loading={queries.some((query) => query.isLoading)} failed={queries.some((query) => query.isError) && { onRetry: () => queries.forEach((query) => void query.refetch()) }} />;
  }
  // The data are right: what is left before the guests see the home is the activation, in the same panel.
  if (!review.data || review.data.openFindings.length === 0) return <ActivateHomePanel item={item} />;
  return <ImportedHome property={property.data} profile={profile.data} review={review.data} />;
}

interface Props {
  property: Property;
  profile: SiteProfile;
  review: PropertyImportReview;
}

function ImportedHome({ property, profile, review }: Props) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const { setDirty } = usePanel();
  const action = usePanelAction();
  const update = useUpdateProperty({ quiet: true });
  const updateCin = useUpdatePropertyCin({ quiet: true });
  const saveTexts = useSaveListingTexts();
  const upload = useUploadPropertyPhotos(property.id);
  const recheck = useMutation({ mutationFn: (field?: string) => propertyActivationApi.recheck(property.id, field) });
  const [values, setValues] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<File[]>([]);

  const findings = review.openFindings;
  const missing = findings.filter((finding) => finding.status === 'missing' && FILLABLE.includes(finding.field));
  const toConfirm = findings.filter((finding) => finding.status === 'confirm');
  const elsewhere = findings.filter((finding) => !missing.includes(finding) && !toConfirm.includes(finding));
  const valueOf = (field: string) => values[field] ?? '';
  const set = (field: string, value: string) => setValues((current) => ({ ...current, [field]: value }));
  const label = (field: string) => t(`activationJourney.import.fields.${field}`);
  const keep = (answer: PropertyImportReview) => client.setQueryData(reviewKey(property.id), answer);

  const current = (field: string): string => {
    const { snapshot } = review;
    switch (field) {
      case 'descriptionIt': return property.description || snapshot.descriptionIt || '';
      case 'descriptionEn': return profile.translations?.en?.description || snapshot.descriptionEn || '';
      case 'beds': return property.beds ? String(property.beds) : '';
      case 'maxGuests': return property.maxGuests > 0 ? t('panels.imported.guests', { count: property.maxGuests }) : '';
      case 'cin': return property.cinCode ?? '';
      case 'photos': return String(property.photoUrls?.length ?? 0);
      case 'nightlyRate': return property.nightlyRate > 0 ? formatCurrency(property.nightlyRate, property.currency, i18n.language) : '';
      case 'ratePlans': return snapshot.ratePlans.map((plan) => plan.name).join(', ');
      default: return '';
    }
  };

  const confirmOne = (finding: ImportFinding) => void action.run(async () => {
    keep(await recheck.mutateAsync(finding.field));
  }, { key: finding.field, fallback: t('activationJourney.import.loadError') });

  const save = () => void action.run(async () => {
    const asks = (field: string) => missing.some((finding) => finding.field === field);
    if (asks('cin') && !isValidCin(valueOf('cin'))) {
      action.setError(t(CIN_FORMAT_MESSAGE_KEY));
      return;
    }
    const changes = {
      ...(asks('descriptionIt') ? { description: valueOf('descriptionIt').trim() } : {}),
      ...(asks('beds') ? { beds: Number(valueOf('beds')) } : {}),
      ...(asks('maxGuests') ? { maxGuests: Number(valueOf('maxGuests')) } : {}),
      ...(asks('nightlyRate') ? { nightlyRate: Number(valueOf('nightlyRate')) } : {}),
    };
    if (Object.keys(changes).length > 0) await update.mutateAsync({ id: property.id, data: changes });
    if (asks('cin')) await updateCin.mutateAsync({ propertyId: property.id, cinCode: normalizeCin(valueOf('cin')) });
    if (asks('descriptionEn')) {
      const drafts = textDraftsFromProfile(profile);
      await saveTexts.mutateAsync({ propertyId: property.id, drafts: { ...drafts, en: { ...drafts.en, description: valueOf('descriptionEn').trim() } } });
    }
    if (asks('photos') && photos.length > 0) {
      await upload.mutateAsync(photos);
      setPhotos([]);
    }
    let answer = await recheck.mutateAsync(undefined);
    for (const finding of toConfirm) answer = await recheck.mutateAsync(finding.field);
    keep(answer);
    if (answer.openFindings.length > 0) action.setError(t('panels.imported.left', { count: answer.openFindings.length }));
  }, { fallback: t('activationJourney.import.loadError') });

  const input = ({ field }: ImportFinding) => {
    if (field === 'photos') {
      return (
        <div key={field} data-panel-needed={photos.length === 0 ? '' : undefined}>
          <Dropzone accept={PHOTO_TYPES} title={t('panels.imported.photos')} buttonLabel={t('panels.imported.choosePhotos')}
            hint={photos.length > 0 ? photos.map((photo) => photo.name).join(', ') : undefined}
            onFiles={(files) => { setPhotos(files); setDirty(true); }} />
        </div>
      );
    }
    const number = NUMBERS.includes(field);
    const needed = (number ? Number(valueOf(field)) > 0 : valueOf(field).trim() !== '') ? undefined : '';
    return (
      <Field key={field} label={field === 'nightlyRate' ? `${label(field)} (${property.currency})` : label(field)}>
        {field.startsWith('description') ? (
          <Textarea rows={5} maxLength={LISTING_DESCRIPTION_MAX} value={valueOf(field)} onChange={(event) => set(field, event.target.value)} data-panel-needed={needed} />
        ) : (
          <Input type={number ? 'number' : 'text'} min={number ? 1 : undefined} step={field === 'nightlyRate' ? '0.01' : undefined} value={valueOf(field)}
            onChange={(event) => set(field, field === 'cin' ? event.target.value.toUpperCase() : event.target.value)} data-panel-needed={needed} />
        )}
      </Field>
    );
  };

  return (
    <PanelFrame
      action={action}
      title={missing.length > 0 ? t('panels.imported.title', { home: property.name }) : t('panels.imported.confirmTitle', { home: property.name, count: toConfirm.length })}
      subtitle={t('activationJourney.import.source', { provider: review.snapshot.provider })}
      submitLabel={t(missing.length > 0 ? 'panels.imported.submit' : 'panels.imported.confirmAll')}
      onSubmit={missing.length > 0 || toConfirm.length > 0 ? save : undefined}
      links={<Link to={propertyEditPath(property.id)} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-3">{t('panels.imported.all')}</Link>}
    >
      {missing.map(input)}
      {toConfirm.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {toConfirm.map((finding) => (
            <li key={finding.field} className="flex items-center gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">{label(finding.field)}</p>
                <p className="line-clamp-4 font-semibold wrap-anywhere">{current(finding.field) || t('panels.imported.noValue')}</p>
                <p className="text-sm text-muted-foreground wrap-anywhere">{finding.reason}</p>
              </div>
              <Button type="button" variant="outline" className="min-h-11" loading={action.busy === finding.field} disabled={action.busy !== null && action.busy !== finding.field} onClick={() => confirmOne(finding)}
                aria-label={t('panels.imported.confirmField', { field: label(finding.field) })}>{t('panels.imported.confirm')}</Button>
            </li>
          ))}
        </ul>
      ) : null}
      {elsewhere.length > 0
        ? <PanelNote tone="warn">{t('panels.imported.elsewhere', { fields: elsewhere.map((finding) => label(finding.field)).join(', ') })}</PanelNote>
        : <PanelNote>{t('panels.imported.rest')}</PanelNote>}
    </PanelFrame>
  );
}
