import { CalendarHeart, Gift, HeartHandshake, Newspaper, type LucideIcon } from 'lucide-react';
import type { CalmTone } from '@/components/shared/calm/calm-tone';
import type { LocalEvent } from '@/api/marketing-studio.api';
import { TEMPLATE_VARIABLES, type MarketingTemplate, type TemplateInput, type TemplateLanguage, type TemplateTheme } from '@/api/marketing-templates.api';
import type { GoalId } from '../campaign-goals';

export const BLANK_TEMPLATE = 'blank';

export const THEME_LOOK: Record<TemplateTheme, { icon: LucideIcon; tone: CalmTone }> = {
  season: { icon: CalendarHeart, tone: 'warning' },
  offer: { icon: Gift, tone: 'success' },
  relationship: { icon: HeartHandshake, tone: 'info' },
  news: { icon: Newspaper, tone: 'neutral' },
};

// The templates a campaign goal suggests first; any other template stays one click away in the gallery.
const GOAL_TEMPLATES: Record<GoalId, readonly string[]> = {
  thanks: ['thanks-review', 'loyal-thanks'],
  comeback: ['comeback-discount'],
  offer: ['last-minute', 'comeback-discount'],
  event: ['local-event'],
  loyal: ['loyal-thanks', 'comeback-discount'],
  custom: [],
};

const TEMPLATE_GOAL: Record<string, GoalId> = {
  'thanks-review': 'thanks',
  'loyal-thanks': 'loyal',
  'comeback-discount': 'comeback',
  'last-minute': 'offer',
  'local-event': 'event',
};

export const templatesOfGoal = (goal: GoalId | null | undefined): readonly string[] => (goal ? GOAL_TEMPLATES[goal] : []);

export const goalOfTemplate = (template: MarketingTemplate): GoalId => TEMPLATE_GOAL[template.key] ?? 'custom';

export const inSeason = (template: MarketingTemplate, month: number): boolean => template.months.length > 0 && template.months.includes(month);

export const currentMonth = (now = new Date()): number =>
  Number(new Intl.DateTimeFormat('en', { month: 'numeric', timeZone: 'Europe/Rome' }).format(now));

// Suggested ones first (in the order of the goal), then the ones of the season, then the rest as the server listed them.
export function orderTemplates(templates: readonly MarketingTemplate[], suggested: readonly string[], month: number): MarketingTemplate[] {
  const rank = (template: MarketingTemplate) => {
    const index = suggested.indexOf(template.key);
    if (index >= 0) return index;
    return inSeason(template, month) ? suggested.length : suggested.length + 1;
  };
  return templates
    .map((template, position) => ({ template, position }))
    .sort((a, b) => rank(a.template) - rank(b.template) || a.position - b.position)
    .map((item) => item.template);
}

// An event chosen in the wizard fills the event's name and date on the server, so the host writes them only without one.
export const inputsToAsk = (template: MarketingTemplate, event: LocalEvent | null | undefined): TemplateInput[] =>
  template.inputs.filter((input) => !(event && (input === 'event_name' || input === 'event_date')));

export const missingInputs = (template: MarketingTemplate, event: LocalEvent | null | undefined, values: Partial<Record<TemplateInput, string>>) =>
  inputsToAsk(template, event).filter((input) => !values[input]?.trim());

export const defaultTemplateLanguage = (language: string): TemplateLanguage => (language.startsWith('en') ? 'en' : 'it');

export const VARIABLE_PATTERN = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

export const TEMPLATE_LIMITS = { name: 120, subject: 200, preheader: 150, headline: 160, body: 8000, callToAction: 60, description: 1000 } as const;
export const TEMPLATE_DESCRIPTION_MIN = 5;

export const unknownVariables = (text: string): string[] =>
  [...text.matchAll(VARIABLE_PATTERN)].map((match) => match[1]).filter((name) => !(TEMPLATE_VARIABLES as readonly string[]).includes(name));
