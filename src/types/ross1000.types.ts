export interface Ross1000Capacity {
  open: boolean;
  occupiedRooms: number;
  availableRooms: number;
  availableBeds: number;
}

export interface Ross1000Preview {
  hash: string;
  arrivals: number;
  departures: number;
  state: string;
  accepted: number;
  rejected: number;
  records?: { key: string; state: string }[];
}

export type Ross1000DayState =
  | 'open'
  | 'problem'
  | 'preview_only'
  | 'ready'
  | 'correction'
  | 'sending'
  | 'unknown'
  | 'partial'
  | 'accepted'
  | 'rejected'
  | 'credentials_rejected';

export interface Ross1000MonthDay {
  day: string;
  arrivals: number;
  departures: number;
  present: number;
  capacity: Ross1000Capacity | null;
  capacityConfirmed: boolean;
  state: Ross1000DayState;
  problem: string | null;
  hash: string | null;
  accepted: number;
  rejected: number;
}

export interface Ross1000Month {
  month: string;
  configured: boolean;
  canSend: boolean;
  credentialsUpdatedAt: string | null;
  days: Ross1000MonthDay[];
}
