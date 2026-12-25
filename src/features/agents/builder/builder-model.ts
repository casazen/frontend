import type { AgentRequestConfirm, AgentRequestState } from '@/types/agents.types';
import type { AgentBuilderRequest } from '../agents-screens';

export type BuilderChoice = Exclude<AgentRequestConfirm['choice'], 'cancel'>;
export type BuilderView = 'write' | 'steps' | 'edit' | 'test' | 'autonomy';
export type BuilderStage = BuilderView | 'opening' | 'start' | 'question' | 'match' | 'covered' | 'gap' | 'testing' | 'done';

export const BUILDER_STEPS = ['request', 'steps', 'test', 'activate'] as const;

/** Nothing to change: the flow that is there already does the job. */
export function isCovered(match: NonNullable<AgentRequestState['match']>): boolean {
  const after = match.after.trim();
  return after === '' || after === match.before.trim();
}

export function stageOf(state: AgentRequestState | null, view: BuilderView | null): BuilderStage {
  if (!state) return view === 'write' ? 'write' : 'start';
  switch (state.status) {
    case 'done': return 'done';
    case 'notPossible': return 'gap';
    case 'match': return !state.match ? 'question' : isCovered(state.match) ? 'covered' : 'match';
    case 'asking':
    case 'conflict': return 'question';
    case 'proposal': return view === 'edit' ? 'edit' : 'steps';
    case 'testing':
      if (!state.test) return view === 'steps' ? 'steps' : 'testing';
      return view ?? 'test';
    case 'ready': return view ?? (state.test ? 'test' : 'autonomy');
  }
}

/** Where a request is: two readings with the same place wait for the same thing. */
export function placeOf(state: AgentRequestState): string {
  return [state.status, state.question?.id ?? '', state.messages.length, state.test ? 'tried' : ''].join(':');
}

export function stepOf(stage: BuilderStage): number {
  if (stage === 'steps' || stage === 'edit') return 1;
  if (stage === 'testing' || stage === 'test') return 2;
  return stage === 'autonomy' || stage === 'done' ? 3 : 0;
}

/** A choice to make between things that need explaining, or between two flows on the same case: the question is the title. */
export function isDecision(state: AgentRequestState): boolean {
  return state.question !== null && (state.status === 'conflict' || state.question.options.some((option) => option.detail));
}

const WITH_STEPPER: readonly BuilderStage[] = ['question', 'steps', 'edit', 'testing', 'test', 'autonomy'];

export function hasStepper(stage: BuilderStage, intent: AgentBuilderRequest['intent'], state: AgentRequestState | null): boolean {
  return (intent === 'new' || intent === 'edit') && WITH_STEPPER.includes(stage) && !(stage === 'question' && state !== null && isDecision(state));
}

/** What the person wrote last and what CasaZen answered to it, without the question, which has its own place. */
export function lastExchange(state: AgentRequestState): { you: string | null; says: string[] } {
  const last = state.messages.map(({ from }) => from).lastIndexOf('you');
  return {
    you: last < 0 ? null : state.messages[last].text,
    says: state.messages.slice(last + 1).map(({ text }) => text).filter((text) => text !== state.question?.text),
  };
}

export function isSingleRequest(state: AgentRequestState): boolean {
  return state.messages.filter(({ from }) => from === 'you').length === 1;
}

/** A request of navigation leads inside the app only: the address comes from an answer written by the AI. */
export function appPath(url: string | undefined): string | null {
  return url && /^\/app(?:\/|\?|$)/.test(url) && !url.includes('\\') && !url.includes('//') ? url : null;
}
