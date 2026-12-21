import {
  CalendarCheck,
  Globe2,
  IdCard,
  MessageSquareText,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { OrgAddon } from '@/types';

export const ADDON_ICONS: Readonly<Record<string, LucideIcon>> = {
  channels: Globe2,
  'direct-booking': CalendarCheck,
  compliance: ShieldCheck,
  identification: IdCard,
  ai: Sparkles,
  'ai-agents': Sparkles,
  'messages-ai': MessageSquareText,
  operations: Wrench,
  fiscal: Receipt,
  sdi: Send,
  revenue: TrendingUp,
  crm: Users,
};

// The server refuses more VAT numbers than this on one Base subscription (CommercialAddonPurchaseService.PrepareBase31).
export const MAX_VAT_COUNT = 10_000;

export function formatMoney(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount);
}

export interface AddonMonthlyCost {
  base: number;
  perProperty: number | null;
  properties: number;
  total: number;
}

export function monthlyCostOf(addon: Pick<OrgAddon, 'priceMonthly' | 'pricePerPropertyMonthly'>, properties: number): AddonMonthlyCost {
  const base = addon.priceMonthly ?? 0;
  const perProperty = addon.pricePerPropertyMonthly;
  const count = Math.max(1, properties);
  return { base, perProperty, properties: count, total: base + (perProperty ?? 0) * count };
}

export function hasPrice(addon: Pick<OrgAddon, 'priceMonthly' | 'pricePerPropertyMonthly'>): boolean {
  return addon.priceMonthly !== null || addon.pricePerPropertyMonthly !== null;
}
