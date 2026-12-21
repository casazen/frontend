import {
  BadgeEuro, BookOpenText, CalendarDays, ChartNoAxesCombined, Globe, House, KeyRound, Landmark, Mail,
  MessageSquareText, Network, ReceiptText, ScanFace, Sparkles, UsersRound, Wrench, type LucideIcon,
} from 'lucide-react';
import type { Tint } from './components/site-blocks';

export const MODULES = {
  ai: { icon: Sparkles, tint: 'terra' },
  pms: { icon: CalendarDays, tint: 'salvia' },
  channels: { icon: Network, tint: 'savoia' },
  booking: { icon: Globe, tint: 'ametista' },
  inbox: { icon: MessageSquareText, tint: 'terra' },
  checkin: { icon: ScanFace, tint: 'savoia' },
  guest: { icon: BookOpenText, tint: 'ametista' },
  payment: { icon: BadgeEuro, tint: 'salvia' },
  revenue: { icon: ChartNoAxesCombined, tint: 'salvia' },
  crm: { icon: Mail, tint: 'ametista' },
  operations: { icon: Wrench, tint: 'terra' },
  compliance: { icon: Landmark, tint: 'savoia' },
  fiscal: { icon: ReceiptText, tint: 'ametista' },
  owners: { icon: UsersRound, tint: 'savoia' },
  rentals: { icon: KeyRound, tint: 'terra' },
  supplier: { icon: House, tint: 'salvia' },
} satisfies Record<string, { icon: LucideIcon; tint: Tint }>;

export type ModuleId = keyof typeof MODULES;
export const MODULE_IDS = Object.keys(MODULES) as ModuleId[];
