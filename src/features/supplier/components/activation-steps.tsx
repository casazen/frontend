import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowRight, Loader2, Upload } from 'lucide-react';
import { FIELD_COLUMNS } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ServiceCategoryPicker } from '@/features/service-requests/components/service-category-picker';
import { isFeatureEnabled } from '@/config/feature-flags';
import { SupplierComuniField, type SupplierComuniValue } from '@/features/supplier/components/supplier-comuni-field';
import { SupplierCoverageField } from '@/features/supplier/components/supplier-coverage-field';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { keepKnownCategories } from '@/lib/service-categories';
import { coverageValueOf, type SupplierCoverageValue } from '@/lib/supplier-coverage';
import { cn } from '@/lib/utils';
import { useComuneDatasetStatus } from '@/queries/use-comuni';
import { useServiceCategories } from '@/queries/use-service-categories';
import { useUpdateSupplierProfile, useUploadSupplierPhotos } from '@/queries/supplier/use-profile';
import type { SupplierProfile } from '@/types/supplier';

export const MAX_SUPPLIER_PHOTOS = 10;
const MAX_BIO_LENGTH = 2000;

interface StepProps {
  profile: SupplierProfile;
  onSaved: () => void;
}

/**
 * The button of a step: as wide as the form while the fields are under each other, its own width once they are two to a row (the forms
 * of the steps are containers, `FIELD_COLUMNS`), so that it does not run across the whole page.
 */
function NextButton({ saving, label }: { saving: boolean; label: string }) {
  return (
    <Button type="submit" disabled={saving} className="w-full @4xl:w-auto">
      {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
      {label} {!saving && <ArrowRight className="ml-2 h-4 w-4" />}
    </Button>
  );
}

/** Step 1: business name and phone (the requirements) and the optional VAT number. */
export function IdentityStep({ profile, onSaved }: StepProps) {
  const { t } = useTranslation();
  const updateProfile = useUpdateSupplierProfile();
  const [legalName, setLegalName] = useState(profile.legalName ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [vatNumber, setVatNumber] = useState(profile.vatNumber ?? '');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync({
        legalName: legalName.trim(),
        phone: phone.trim(),
        vatNumber: vatNumber.trim(),
      });
      onSaved();
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.activation.saveError'));
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="@container space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('supplier.activation.identity.title')}</CardTitle>
        </CardHeader>
        <CardContent className={cn(FIELD_COLUMNS, 'gap-y-4')}>
          <div>
            <Label htmlFor="legal-name">{t('supplier.activation.identity.legalName')}</Label>
            <Input
              id="legal-name"
              value={legalName}
              maxLength={300}
              onChange={(e) => setLegalName(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="phone">{t('supplier.activation.identity.phone')}</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              maxLength={50}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1"
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('supplier.activation.identity.phoneHint')}</p>
          </div>
          <div>
            <Label htmlFor="vat-number">{t('supplier.activation.identity.vatNumber')}</Label>
            <Input
              id="vat-number"
              value={vatNumber}
              maxLength={20}
              onChange={(e) => setVatNumber(e.target.value)}
              className="mt-1"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t('supplier.activation.identity.email')}: {profile.email}
          </p>
        </CardContent>
      </Card>
      <NextButton saving={updateProfile.isPending} label={t('supplier.activation.next')} />
    </form>
  );
}

/** Step 2: service categories and where the supplier works: comuni of the ISTAT list and, with the flag on, whole regions and radii. */
export function ServicesStep({ profile, onSaved }: StepProps) {
  const { t } = useTranslation();
  const updateProfile = useUpdateSupplierProfile();
  const { data: categoryCodes } = useServiceCategories();
  const [categories, setCategories] = useState<string[]>(profile.categories ?? []);
  const [comuni, setComuni] = useState<SupplierComuniValue>(() => {
    const istatCodes = profile.comuneIstatCodes ?? [];
    return { istatCodes, legacy: (profile.comuni ?? []).filter((entry) => !istatCodes.includes(entry)) };
  });
  const comuneStatus = useComuneDatasetStatus();
  const comuneListAvailable = comuneStatus.data?.datasetAvailable === true;
  const { flags } = useFeatureFlags();
  const coverageOn = isFeatureEnabled(flags, 'supplierCoverageAreas');
  const [coverage, setCoverage] = useState<SupplierCoverageValue>(() => coverageValueOf(profile.coverage));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync({
        categories: keepKnownCategories(categories, categoryCodes),
        comuni: comuni.legacy,
        // Only while the official list is imported: the API refuses ISTAT codes otherwise and keeps the stored ones.
        ...(comuneListAvailable ? { comuneIstatCodes: comuni.istatCodes } : {}),
        ...(coverageOn ? { coverageRegions: coverage.regions, coverageRadiusAreas: coverage.radiusAreas } : {}),
      });
      onSaved();
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.activation.saveError'));
    }
  };

  const saving = updateProfile.isPending;
  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="@container space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('supplier.activation.services.title')}</CardTitle>
        </CardHeader>
        <CardContent className={cn(FIELD_COLUMNS, 'gap-y-4')}>
          <div>
            <Label>{t('supplier.serviceCategories')}</Label>
            <p className="mb-2 text-xs text-muted-foreground">{t('supplier.categoriesHint')}</p>
            <ServiceCategoryPicker value={categories} onChange={setCategories} disabled={saving} />
          </div>
          <div>
            <Label htmlFor="comuni">{t('supplier.operatingMunicipalities')}</Label>
            <div className="mt-1">
              <SupplierComuniField
                id="comuni"
                value={comuni}
                known={profile.operatingComuni}
                onChange={setComuni}
                disabled={saving}
              />
            </div>
          </div>
          {coverageOn ? (
            <div role="group" aria-labelledby="coverage-label">
              <p id="coverage-label" className="text-sm font-medium">
                {t('supplier.coverage.title')}
              </p>
              <div className="mt-1">
                <SupplierCoverageField id="coverage" value={coverage} known={profile.coverage} onChange={setCoverage} disabled={saving} />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <NextButton saving={saving} label={t('supplier.activation.next')} />
    </form>
  );
}

function PhotosSection({ profile }: { profile: SupplierProfile }) {
  const { t } = useTranslation();
  const uploadPhotos = useUploadSupplierPhotos();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photos = profile.photoUrls ?? [];

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (files.length === 0) return;
    if (photos.length + files.length > MAX_SUPPLIER_PHOTOS) {
      toast.error(t('supplier.activation.showcase.max', { max: MAX_SUPPLIER_PHOTOS }));
      return;
    }
    try {
      await uploadPhotos.mutateAsync(files);
      toast.success(t('supplier.activation.showcase.uploaded'));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.activation.showcase.uploadError'));
    }
  };

  return (
    <div className="space-y-3" data-testid="supplier-photos-section">
      <div>
        <Label>{t('supplier.activation.showcase.title')}</Label>
        <p className="text-xs text-muted-foreground">{t('supplier.activation.showcase.description')}</p>
      </div>
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((url) => (
            <div key={url} className="aspect-square overflow-hidden rounded-lg border">
              <img src={url} alt="" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(event) => void handleFiles(event)}
          data-testid="supplier-showcase-file-input"
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploadPhotos.isPending || photos.length >= MAX_SUPPLIER_PHOTOS}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploadPhotos.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          {t('supplier.activation.showcase.add')}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t('supplier.activation.showcase.count', { current: photos.length, max: MAX_SUPPLIER_PHOTOS })}
        </span>
      </div>
    </div>
  );
}

export function PresentationStep({ profile, onSaved }: StepProps) {
  const { t } = useTranslation();
  const updateProfile = useUpdateSupplierProfile();
  const [bio, setBio] = useState(profile.bio ?? '');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync({ bio: bio.trim() });
      onSaved();
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.activation.saveError'));
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="@container space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('supplier.activation.profile.title')}</CardTitle>
        </CardHeader>
        <CardContent className={cn(FIELD_COLUMNS, 'gap-y-6')}>
          <div className="space-y-2">
            <Label htmlFor="bio">{t('supplier.activation.profile.label')}</Label>
            <Textarea
              id="bio"
              value={bio}
              maxLength={MAX_BIO_LENGTH}
              rows={5}
              onChange={(e) => setBio(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t('supplier.activation.profile.hint')}</p>
            <p className="text-right text-xs text-muted-foreground">
              {t('supplier.activation.profile.counter', { count: bio.length, max: MAX_BIO_LENGTH })}
            </p>
          </div>
          <PhotosSection profile={profile} />
        </CardContent>
      </Card>
      <NextButton saving={updateProfile.isPending} label={t('supplier.activation.next')} />
    </form>
  );
}
