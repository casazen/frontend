import { matchesSearch } from '@/components/shared/list-view/list-data';
import type { FeatureFlags } from '@/config/feature-flags';
import { getManifestEntry, isEntryAvailable, type PermissionPredicate } from '@/config/route-manifest';
import { HOUSE_GUIDE_SETTINGS_PATH, houseGuidePath, propertyTabPath, propertyWizardPath } from '@/features/properties/properties-paths';
import type { TFunction } from 'i18next';

export function canOpenHouseGuide(hasPermission: PermissionPredicate, flags: Partial<FeatureFlags>, canOpen: (path: string) => boolean) {
  const entry = getManifestEntry(HOUSE_GUIDE_SETTINGS_PATH);
  return !!entry && isEntryAvailable(entry, hasPermission, flags, canOpen);
}

export function propertySettingsOptions(t: TFunction, query: string, canEdit: boolean, houseGuide = false) {
  const title = t('workspaceView.propertySettings');
  return [
    ...(canEdit ? [
      { key: 'base', label: t('propertyWizard.steps.base.label'), to: (id: string) => propertyWizardPath(id, 'base') },
      { key: 'photos', label: t('propertyWizard.steps.photos.label'), to: (id: string) => propertyWizardPath(id, 'photos') },
      { key: 'descriptions', label: t('propertyWizard.steps.descriptions.label'), to: (id: string) => propertyWizardPath(id, 'descriptions') },
      { key: 'rules', label: t('propertyWizard.steps.rules.label'), to: (id: string) => propertyWizardPath(id, 'rules') },
    ] : []),
    ...(houseGuide ? [{ key: 'guide', label: t('houseGuideSettings.title'), to: (id: string) => houseGuidePath(id) }] : []),
    ...(canEdit ? [
      { key: 'amenities', label: t('property.form.amenities.title'), to: (id: string) => propertyWizardPath(id, 'amenities') },
      { key: 'prices', label: t('propertyWizard.steps.prices.label'), to: (id: string) => propertyWizardPath(id, 'prices') },
    ] : []),
    { key: 'documents', label: t('property.detail.tabs.documents'), to: (id: string) => propertyTabPath(id, 'documents') },
    { key: 'ical', label: t('property.detail.tabs.ical'), to: (id: string) => propertyTabPath(id, 'ical') },
  ].filter(option => matchesSearch(title + ' ' + option.label, query.trim()));
}
