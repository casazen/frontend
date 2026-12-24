export const HOST_EXTRAS_KEY = 'host-extras';

export interface Extra {
  id: string;
  name: string;
  description: string;
  price: number;
  pricing: typeof priceModes[number];
  inventory: number | null;
  cutoffHours: number;
  duringStay: boolean;
  requiresApproval: boolean;
  calendar: typeof calendars[number];
  defaultTime?: string | null;
  published: boolean;
  hasTranslations?: boolean;
}
export const priceModes = ['Fixed', 'PerNight', 'PerGuest', 'PerUnit'] as const;
export const calendars = ['None', 'EarlyCheckIn', 'LateCheckOut'] as const;
const movesStayTime = /check[\s-]?out|early[\s-]?check|check[\s-]?in anticipato|arrivo anticipato|partenza posticipata|uscita posticipata/i;
export function looksLikeStayTime(extra: Pick<Extra, 'name' | 'calendar'>): boolean {
  return extra.calendar === 'None' && movesStayTime.test(extra.name);
}
export const emptyHostExtra: Extra = {
  id: '00000000-0000-0000-0000-000000000000', name: '', description: '', price: 10, pricing: 'Fixed', inventory: null,
  cutoffHours: 0, duringStay: false, requiresApproval: false, calendar: 'None', defaultTime: null, published: false,
};
