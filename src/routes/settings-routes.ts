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
    // Ranked above the property sheet, whose `:propertyId` would otherwise take the slugs of the pages.
    { path: 'properties/groups', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).PropertyGroupsSettingsPage }) },
    { path: 'properties/defaults', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).PropertyDefaultsSettingsPage }) },
    { path: 'properties/bulk', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).PropertyBulkSettingsPage }) },
    { path: 'properties/:propertyId/:section?', lazy: async () => ({ Component: (await import('@/features/settings-center/property-sheet/property-sheet-page')).PropertySheetPage }) },
    { path: 'operations/agents/flows/:flowId', lazy: async () => ({ Component: (await import('@/features/agents/agent-settings-routes')).AgentFlowSettingsPage }) },
    { path: 'operations/agents/runs/:runId', lazy: async () => ({ Component: (await import('@/features/agents/agent-settings-routes')).AgentRunSettingsPage }) },
    { path: ':section/:page?', lazy: async () => ({ Component: (await import('@/features/settings-center/settings-section-page')).SettingsSectionPage }) },
  ],
};
