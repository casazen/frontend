import { Bed, Broom, Clock, Code, Eye, Globe, Link2, MessageSquare, Sparkles, User, Workflow, type LucideIcon } from 'lucide-react';
import type { AgentChipKind } from '../agents-model';

export interface Look {
  icon: LucideIcon;
  tone: string;
}

const ROUTINE_TONE = 'bg-[#dcecec] text-(--ink-700)';
const AGENT_TONE = 'bg-[#ece6fa] text-(--ametista-700)';
const SCRIPT_TONE = 'bg-[#e4edfd] text-[#1f4fa8]';
const WEBHOOK_TONE = 'bg-[#fde8dc] text-(--terra-800)';
const PERSON_TONE = 'bg-[#fdf0d8] text-[#8a4b05]';
const PLAIN_TONE = 'bg-(--stone-100) text-(--stone-700)';

const KIND: Record<AgentChipKind, Look> = {
  routine: { icon: Workflow, tone: ROUTINE_TONE },
  agent: { icon: Sparkles, tone: AGENT_TONE },
  agents: { icon: Sparkles, tone: AGENT_TONE },
  check: { icon: Eye, tone: AGENT_TONE },
  script: { icon: Code, tone: SCRIPT_TONE },
  webhook: { icon: Link2, tone: WEBHOOK_TONE },
  confirm: { icon: User, tone: PERSON_TONE },
  builtin: { icon: Clock, tone: PLAIN_TONE },
  browser: { icon: Globe, tone: AGENT_TONE },
};

/** The look of the subject of a question or of a step in the story of a job. */
const TOPICS: readonly (Look & { test: RegExp })[] = [
  { test: /^(?:booking|stay|guest|pric)/, icon: Bed, tone: PERSON_TONE },
  { test: /^portal/, icon: Globe, tone: 'bg-[#e4edfd] text-[#1f4fa8]' },
  { test: /^message/, icon: MessageSquare, tone: 'bg-[#fce8ee] text-[#9b2c4e]' },
  { test: /^(?:amount|supplier|cleaning|proof)/, icon: Broom, tone: 'bg-[#dceff2] text-[#1c5f6e]' },
];

export const kindLook = (kind: AgentChipKind): Look => KIND[kind];

export const topicLook = (code: string): Look => TOPICS.find(({ test }) => test.test(code)) ?? KIND.agent;

export const AGENT_PILL_CLASS = 'shrink-0 whitespace-nowrap px-2.5 py-1 text-[13px] leading-normal ring-0';

export const LINK_BUTTON = 'inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary-text underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
