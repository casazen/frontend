import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, X } from 'lucide-react';
import { ComunePicker } from '@/components/shared/comune-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { ITALIAN_REGIONS, RADIUS_KM, radiusPlace, regionName, type SupplierCoverageValue } from '@/lib/supplier-coverage';
import type { Comune } from '@/types/comune.types';
import type { SupplierCoverage, SupplierCoverageRadius } from '@/types/supplier';

interface SupplierCoverageFieldProps {
  id: string;
  value: SupplierCoverageValue;
  known?: SupplierCoverage;
  onChange: (value: SupplierCoverageValue) => void;
  disabled?: boolean;
}

type Centre = Pick<SupplierCoverageRadius, 'comuneIstatCode' | 'comuneName' | 'provinceCode'>;

export function SupplierCoverageField({ id, value, known, onChange, disabled = false }: SupplierCoverageFieldProps) {
  const { t } = useTranslation();
  const hintId = useId();
  const [centres, setCentres] = useState<Record<string, Centre>>(() =>
    Object.fromEntries((known?.radiusAreas ?? []).map((area) => [area.comuneIstatCode, area])),
  );
  const [centre, setCentre] = useState<Comune | null>(null);
  const [km, setKm] = useState<string>(String(RADIUS_KM.suggested));

  const radius = Number(km);
  const radiusValid = Number.isInteger(radius) && radius >= RADIUS_KM.min && radius <= RADIUS_KM.max;
  const full = value.radiusAreas.length >= RADIUS_KM.maxAreas;

  const addRegion = (istatCode: string) => {
    if (!istatCode || value.regions.includes(istatCode)) return;
    onChange({ ...value, regions: [...value.regions, istatCode] });
  };

  const addRadius = () => {
    if (!centre || !radiusValid || full) return;
    setCentres((current) => ({
      ...current,
      [centre.istatCode]: { comuneIstatCode: centre.istatCode, comuneName: centre.name, provinceCode: centre.provinceCode },
    }));
    onChange({
      ...value,
      radiusAreas: [...value.radiusAreas.filter((area) => area.comuneIstatCode !== centre.istatCode), { comuneIstatCode: centre.istatCode, radiusKm: radius }],
    });
    setCentre(null);
  };

  return (
    <div className="space-y-4" data-testid="supplier-coverage-field">
      <p id={hintId} className="text-sm text-foreground/70">
        {t('supplier.coverage.hint')}
      </p>

      <div className="space-y-2">
        <Label htmlFor={`${id}-region`}>{t('supplier.coverage.regionsLabel')}</Label>
        <Select
          id={`${id}-region`}
          value=""
          disabled={disabled}
          aria-describedby={hintId}
          onChange={(event) => addRegion(event.target.value)}
          data-testid="supplier-coverage-region"
        >
          <option value="">{t('supplier.coverage.addRegion')}</option>
          {ITALIAN_REGIONS.filter((region) => !value.regions.includes(region.istatCode)).map((region) => (
            <option key={region.istatCode} value={region.istatCode}>
              {region.name}
            </option>
          ))}
        </Select>
        {value.regions.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label={t('supplier.coverage.regionsLabel')} data-testid="supplier-coverage-regions">
            {value.regions.map((code) => {
              const label = t('supplier.coverage.regionLabel', { name: regionName(code) });
              return (
                <Chip key={code} label={label} testId={`supplier-coverage-region-${code}`} disabled={disabled}
                  removeLabel={t('supplier.comuni.remove', { name: label })}
                  onRemove={() => onChange({ ...value, regions: value.regions.filter((candidate) => candidate !== code) })} />
              );
            })}
          </ul>
        ) : null}
      </div>

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-sm font-medium">{t('supplier.coverage.radiusTitle')}</legend>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto] sm:items-end">
          <div className="min-w-0 space-y-1">
            <Label htmlFor={`${id}-centre`} className="text-xs text-foreground/70">
              {t('supplier.coverage.centreLabel')}
            </Label>
            <ComunePicker
              id={`${id}-centre`}
              istatCode={centre?.istatCode ?? null}
              onChange={setCentre}
              disabled={disabled || full}
              placeholder={t('supplier.coverage.centrePlaceholder')}
              data-testid="supplier-coverage-centre"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${id}-km`} className="text-xs text-foreground/70">
              {t('supplier.coverage.kmLabel')}
            </Label>
            <Input
              id={`${id}-km`}
              type="number"
              inputMode="numeric"
              min={RADIUS_KM.min}
              max={RADIUS_KM.max}
              step={1}
              value={km}
              aria-invalid={!radiusValid || undefined}
              onChange={(event) => setKm(event.target.value)}
              data-testid="supplier-coverage-km"
            />
          </div>
          <Button type="button" variant="outline" className="min-h-11" disabled={!centre || !radiusValid || full} onClick={addRadius}
            data-testid="supplier-coverage-add-radius">
            {t('supplier.coverage.addRadius')}
          </Button>
        </div>
        {!radiusValid ? (
          <p role="alert" className="text-xs text-danger-foreground">
            {t('supplier.coverage.kmInvalid', { min: RADIUS_KM.min, max: RADIUS_KM.max })}
          </p>
        ) : null}
        {full ? <p className="text-xs text-foreground/70">{t('supplier.coverage.radiusFull', { max: RADIUS_KM.maxAreas })}</p> : null}
        {value.radiusAreas.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label={t('supplier.coverage.radiusTitle')} data-testid="supplier-coverage-radii">
            {value.radiusAreas.map((area) => {
              const known = centres[area.comuneIstatCode] ?? { comuneIstatCode: area.comuneIstatCode };
              const label = t('supplier.coverage.radiusLabel', { km: area.radiusKm, place: radiusPlace(known, t) });
              return (
                <Chip key={area.comuneIstatCode} label={label} testId={`supplier-coverage-radius-${area.comuneIstatCode}`} disabled={disabled}
                  removeLabel={t('supplier.comuni.remove', { name: label })}
                  onRemove={() => onChange({ ...value, radiusAreas: value.radiusAreas.filter((candidate) => candidate.comuneIstatCode !== area.comuneIstatCode) })} />
              );
            })}
          </ul>
        ) : null}
      </fieldset>
    </div>
  );
}

function Chip({ label, testId, disabled, removeLabel, onRemove }: { label: string; testId: string; disabled: boolean; removeLabel: string; onRemove: () => void }) {
  return (
    <li data-testid={testId} className="flex max-w-full items-center gap-1 rounded-full bg-secondary py-0.5 pl-3 pr-1 text-xs font-medium">
      <MapPin aria-hidden="true" className="size-3 shrink-0" />
      <span className="min-w-0 break-words">{label}</span>
      {!disabled ? (
        <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label={removeLabel} onClick={onRemove}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      ) : null}
    </li>
  );
}
