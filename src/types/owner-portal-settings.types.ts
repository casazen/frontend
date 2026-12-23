import type { SettingsLastChange } from './settings-audit.types';

export interface OwnerPortalVisibility {
  showBookings: boolean;
  showStatements: boolean;
  showDocuments: boolean;
  allowMessages: boolean;
  defaultLanguage: string;
}

export interface OwnerPortalSettings extends OwnerPortalVisibility, SettingsLastChange {}
