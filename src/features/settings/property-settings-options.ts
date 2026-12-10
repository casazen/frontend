import { matchesSearch } from '@/components/shared/list-view/list-data';
import { propertyTabPath, propertyWizardPath } from '@/features/properties/properties-paths';
import type { TFunction } from 'i18next';

export function propertySettingsOptions(t: TFunction, query: string, canEdit: boolean) {
  const title = t('workspaceView.propertySettings');
  return [
    ...(canEdit ? [
      { key: 'base', label: t('propertyWizard.steps.base.label'), to: (id: string) => propertyWizardPath(id, 'base') },
      { key: 'photos', label: t('propertyWizard.steps.photos.label'), to: (id: string) => propertyWizardPath(id, 'photos') },
      { key: 'descriptions', label: t('propertyWizard.steps.descriptions.label'), to: (id: string) => propertyWizardPath(id, 'descriptions') },
      { key: 'rules', label: t('propertyWizard.steps.rules.label'), to: (id: string) => propertyWizardPath(id, 'rules') },
      { key: 'amenities', label: t('property.form.amenities.title'), to: (id: string) => propertyWizardPath(id, 'amenities') },
      { key: 'prices', label: t('propertyWizard.steps.prices.label'), to: (id: string) => propertyWizardPath(id, 'prices') },
    ] : []),
    { key: 'documents', label: t('property.detail.tabs.documents'), to: (id: string) => propertyTabPath(id, 'documents') },
    { key: 'ical', label: t('property.detail.tabs.ical'), to: (id: string) => propertyTabPath(id, 'ical') },
  ].filter(option => matchesSearch(title + ' ' + option.label, query.trim()));
}
