export interface UserReference {
  userId: string;
  displayName: string | null;
}

export interface SettingsLastChange {
  updatedAt?: string | null;
  updatedBy?: UserReference | null;
}
