import { useContext, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { ChoiceLookContext } from '@/components/ui/choice-look';
import { DeskPill } from '@/components/shared/desk/desk';
import { SupplierFace } from '@/features/marketplace/components/supplier-card';
import { RecommendedBadge } from '@/features/marketplace/components/recommended-badge';
import { VerifiedBadge } from '@/features/marketplace/components/verified-badge';
import { supplierFacts } from '@/features/marketplace/lib/supplier-labels';
import type { SupplierPicker } from '@/types/service-request';

function supplierDescription(supplier: SupplierPicker, t: TFunction, language: string): ReactNode {
  const facts = supplierFacts(supplier, t, language) ?? t('requestWizard.who.priceOnRequest');
  const services = (supplier.services ?? []).slice(0, 3).map((service) => service.name);
  return (
    <span className="flex flex-col gap-1">
      <span>{facts}</span>
      {services.length > 0 ? <span className="text-xs text-foreground/70">{services.join(' · ')}</span> : null}
    </span>
  );
}

// Every supplier of the list covers the property: what is left to say is how, and only when the answer leaves one way.
function coverageOf(supplier: SupplierPicker, city: string | null | undefined): 'direct' | 'radius' | 'region' | null {
  if (!city) return null;
  if (supplier.comuni.some((comune) => comune.toLocaleLowerCase() === city.toLocaleLowerCase())) return 'direct';
  const radius = (supplier.coverage?.radiusAreas.length ?? 0) > 0;
  const region = (supplier.coverage?.regions.length ?? 0) > 0;
  return radius === region ? null : radius ? 'radius' : 'region';
}

function SupplierRows({ items, chosen, onChoose, name, testIdPrefix, legend, city }: SupplierChoicesProps) {
  const { t, i18n } = useTranslation();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{legend ?? t('requestWizard.who.suppliers')}</legend>
      <div className="divide-y divide-muted border-b border-muted">
        {items.map((supplier) => {
          const coverage = coverageOf(supplier, city);
          const facts = supplierFacts(supplier, t, i18n.language) ?? t('requestWizard.who.priceOnRequest');
          const services = (supplier.services ?? []).slice(0, 3).map((service) => service.name);
          return (
            <label key={supplier.orgId} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-sm py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
              <input type="radio" className="peer sr-only" name={name} value={supplier.orgId} checked={chosen === supplier.orgId} onChange={() => onChoose(supplier)} data-testid={`${testIdPrefix}-${supplier.orgId}`} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                  {supplier.legalName}
                  {supplier.hostOrigin !== undefined && <Badge variant="outline">{t(supplier.hostOrigin ? 'supplier.trusted.privateSupplier' : 'supplier.trusted.marketplace')}</Badge>}
                  {supplier.recommended ? <RecommendedBadge /> : null}
                  {supplier.verified ? <VerifiedBadge /> : null}
                </span>
                <span className="text-[13px] leading-normal text-muted-foreground">{[coverage ? t(`requestWizard.who.coverage.${coverage}`) : null, facts].filter(Boolean).join(' · ')}</span>
                {services.length > 0 ? <span className="text-xs text-muted-foreground">{services.join(' · ')}</span> : null}
              </span>
              {chosen === supplier.orgId ? (
                <DeskPill tone="success" className="gap-1"><Check aria-hidden="true" className="size-3" />{t('requestWizard.who.chosen')}</DeskPill>
              ) : (
                <span aria-hidden="true" className="inline-flex min-h-9 items-center rounded-md border border-(--stone-400) bg-card px-3 text-[13px] font-semibold pointer-coarse:min-h-11">{t('requestWizard.who.choose')}</span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface SupplierChoicesProps {
  items: readonly SupplierPicker[];
  chosen: string;
  onChoose: (supplier: SupplierPicker) => void;
  name: string;
  testIdPrefix: string;
  legend?: string;
  /** The comune of the property, to say how the supplier covers it. */
  city?: string | null;
}

export function SupplierChoices(props: SupplierChoicesProps) {
  return useContext(ChoiceLookContext) === 'row' ? <SupplierRows {...props} /> : <SupplierTiles {...props} />;
}

function SupplierTiles({ items, chosen, onChoose, name, testIdPrefix, legend }: SupplierChoicesProps) {
  const { t, i18n } = useTranslation();
  return (
    <ChoiceGroup legend={legend ?? t('requestWizard.who.suppliers')} minCardWidth={16}>
      {items.map((supplier) => (
        <ChoiceCard
          key={supplier.orgId}
          name={name}
          value={supplier.orgId}
          checked={chosen === supplier.orgId}
          onChange={() => onChoose(supplier)}
          media={<SupplierFace supplier={supplier} />}
          title={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {supplier.legalName}
              {supplier.hostOrigin !== undefined && <Badge variant="outline">{t(supplier.hostOrigin ? 'supplier.trusted.privateSupplier' : 'supplier.trusted.marketplace')}</Badge>}
              {supplier.recommended ? <RecommendedBadge /> : null}
              {supplier.verified ? <VerifiedBadge /> : null}
            </span>
          }
          description={supplierDescription(supplier, t, i18n.language)}
          data-testid={`${testIdPrefix}-${supplier.orgId}`}
        />
      ))}
    </ChoiceGroup>
  );
}
