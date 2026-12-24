import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { routinesApi } from '@/api/routines.api';
import type { RoutineProposal, RoutineTurn } from '@/types';
import { messagesOf, saidBy, turnsToSend } from './automation-model';

/** `shown` is what the person sees again of an answer: the server also gets the texts and the choices it came with. */
export interface SpokenTurn extends RoutineTurn {
  shown?: string;
}

export interface RoutineConversationState {
  /** What was said before the last answer. */
  turns: SpokenTurn[];
  answer: RoutineProposal | 'failed' | null;
  /** The text of each message of the proposal, as the person left it. */
  bodies: string[];
  reading: boolean;
  send: (text: string) => void;
  setBody: (index: number, text: string) => void;
}

export function useRoutineConversation(): RoutineConversationState {
  const { t } = useTranslation();
  const [turns, setTurns] = useState<SpokenTurn[]>([]);
  const [answer, setAnswer] = useState<RoutineProposal | 'failed' | null>(null);
  const [bodies, setBodies] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const turn = useRef(0);
  useEffect(() => () => { turn.current += 1; }, []);

  const send = async (text: string) => {
    const mine = ++turn.current;
    const said = answer === 'failed' || !answer ? '' : saidBy(answer, bodies)
      || (answer.outcome === 'Question' ? t('automation.talk.whichHome') : answer.outcome === 'Unclear' ? t('automation.talk.unclear') : '');
    const shown = answer && answer !== 'failed' ? answer.routine?.summary ?? answer.message ?? undefined : undefined;
    const next: SpokenTurn[] = [...turns, ...(said ? [{ from: 'casazen' as const, text: said, shown }] : []), { from: 'host', text: text.trim() }];
    setTurns(next);
    setAnswer(null);
    setReading(true);
    const read = await routinesApi.propose(turnsToSend(next)).catch(() => 'failed' as const);
    if (mine !== turn.current) return;
    setAnswer(read);
    setBodies(read !== 'failed' && read.routine ? messagesOf(read.routine).map((action) => action.body ?? '') : []);
    setReading(false);
  };

  return {
    turns, answer, bodies, reading,
    send: (text) => void send(text),
    setBody: (index, text) => setBodies((current) => current.map((body, at) => (at === index ? text : body))),
  };
}
