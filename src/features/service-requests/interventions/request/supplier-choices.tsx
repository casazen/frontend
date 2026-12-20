import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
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

interface SupplierChoicesProps {
  items: readonly SupplierPicker[];
  chosen: string;
  onChoose: (supplier: SupplierPicker) => void;
  name: string;
  testIdPrefix: string;
  legend?: string;
}

export function SupplierChoices({ items, chosen, onChoose, name, testIdPrefix, legend }: SupplierChoicesProps) {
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
