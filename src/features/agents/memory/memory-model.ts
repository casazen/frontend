import type { AgentMemoryItem } from '@/types/agents.types';

export const MEMORY_TOPICS = ['property', 'supplier', 'guestRequests', 'solutions', 'person', 'flow', 'organization'] as const;
export type MemoryTopic = (typeof MEMORY_TOPICS)[number];
export type MemoryFilter = 'all' | MemoryTopic;

export const WRITABLE_TOPICS = ['organization', 'property', 'supplier'] as const;
export type WritableTopic = (typeof WRITABLE_TOPICS)[number];

const CODES = ['operator', 'observed', 'system'] as const;
export type MemoryOrigin = (typeof CODES)[number];

export interface MemoryFilters {
  text: string;
  topic: MemoryFilter;
  subject: string | null;
  origin: MemoryOrigin | null;
}

export const NO_MEMORY_FILTERS: MemoryFilters = { text: '', topic: 'all', subject: null, origin: null };

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function topicOf(item: Pick<AgentMemoryItem, 'scope'>): MemoryTopic {
  const scope = lowerFirst(item.scope);
  return MEMORY_TOPICS.find((topic) => topic === scope) ?? 'organization';
}

/** The counts of the guests and the solved errors come only from CasaZen: a person can only remove them. */
export function isEditable(item: Pick<AgentMemoryItem, 'scope'>): boolean {
  const topic = topicOf(item);
  return topic !== 'guestRequests' && topic !== 'solutions';
}

/** `null` when the server already says in words where the information comes from. */
export function originOf(item: Pick<AgentMemoryItem, 'source'>): MemoryOrigin | null {
  const source = lowerFirst(item.source);
  return CODES.find((code) => code === source) ?? null;
}

export function filterMemory(items: readonly AgentMemoryItem[], { text, topic, subject, origin }: MemoryFilters): AgentMemoryItem[] {
  const wanted = text.trim().toLocaleLowerCase();
  return items.filter((item) => (topic === 'all' || topicOf(item) === topic)
    && (subject === null || item.subject?.id === subject)
    && (origin === null || originOf(item) === origin)
    && (!wanted || `${item.text} ${item.subject?.label ?? ''}`.toLocaleLowerCase().includes(wanted)));
}

export function subjectsOf(items: readonly AgentMemoryItem[]): { id: string; label: string }[] {
  const subjects = new Map(items.flatMap(({ subject }) => (subject ? [[subject.id, subject.label] as const] : [])));
  return [...subjects].map(([id, label]) => ({ id, label })).sort((one, other) => one.label.localeCompare(other.label));
}
