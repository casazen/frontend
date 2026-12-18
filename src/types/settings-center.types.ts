export interface SettingsSectionState {
  key: string;
  module: string | null;
  state: 'Active' | 'NotIncluded' | 'Hidden';
  toComplete: string[];
  canEdit: boolean;
}

export interface SettingsSections {
  isBillingAdmin: boolean;
  sections: SettingsSectionState[];
}
