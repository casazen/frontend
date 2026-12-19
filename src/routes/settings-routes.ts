import type { RouteObject } from 'react-router-dom';
import { SettingsLayout } from '@/features/settings-center/settings-layout';

/** `/app/settings`: the one place where the organization configures everything (flag `unifiedNavigation`). */
export const settingsRoutes: RouteObject = {
  path: 'settings',
  Component: SettingsLayout,
  children: [
    { index: true, lazy: async () => ({ Component: (await import('@/features/settings-center/settings-hub-page')).SettingsHubPage }) },
    { path: 'me', lazy: async () => ({ Component: (await import('@/features/profile/profile-page')).ProfilePage }) },
    { path: 'me/notifications', lazy: async () => ({ Component: (await import('@/features/profile/notification-preferences-page')).NotificationPreferencesPage }) },
    // Ranked above the property sheet, whose `:propertyId` would otherwise take the page slug.
    { path: 'properties/groups', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).PropertyGroupsSettingsPage }) },
    { path: 'properties/:propertyId/:section?', lazy: async () => ({ Component: (await import('@/features/settings-center/property-sheet/property-sheet-page')).PropertySheetPage }) },
    { path: ':section/:page?', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).SettingsSectionPage }) },
  ],
};
