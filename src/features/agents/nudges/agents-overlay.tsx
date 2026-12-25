import { Suspense, useEffect, useState } from 'react';
import { useAgentNotices, useAgentSuggestions, useSeeAgentNotice } from '@/queries/agents.queries';
import { useCurrentUser } from '@/queries/use-users';
import { useAgentsStore } from '../agents-store';
import { useAgentScreens } from '../agents-screens';
import { RunNowPanel } from '../components/try-panels';
import { ImprovementPanel } from '../improvements/improvement-panel';
import { useAgentsOn } from '../use-agents-on';
import { NoticePanel, HandedOverPanel } from './notice-panels';
import { NudgeCard } from './nudge-card';
import { markSuggested, nextNudge, nudgeId, suggestedToday } from './nudge-model';
import { SuggestionPanel } from './suggestion-panel';
import { useQuietMoment } from './use-quiet-moment';

/** The panels of the agents over any page, and the one thing CasaZen says at a time. */
export default function AgentsOverlay() {
  const { panel, close } = useAgentsStore();
  const { builder: Builder, portal: Portal } = useAgentScreens();
  return (
    <>
      <Nudges />
      {panel?.kind === 'build' && Builder ? <Suspense fallback={null}><Builder request={panel.request} onClose={close} /></Suspense> : null}
      {panel?.kind === 'run' ? <RunNowPanel flow={panel.flow} subject={panel.subject} onClose={close} /> : null}
      {panel?.kind === 'suggestion' ? <SuggestionPanel suggestion={panel.suggestion} onClose={close} /> : null}
      {panel?.kind === 'improvement' ? <ImprovementPanel key={panel.improvement.id} improvement={panel.improvement} onClose={close} /> : null}
      {panel?.kind === 'notice' ? <NoticePanel notice={panel.notice} onClose={close} /> : null}
      {panel?.kind === 'portal' && Portal ? <Suspense fallback={null}><Portal key={panel.connectionId ?? 'new'} connectionId={panel.connectionId} details={panel.details} onClose={close} /></Suspense> : null}
      {panel?.kind === 'handedOver' ? <HandedOverPanel notices={panel.notices} onClose={close} /> : null}
    </>
  );
}

function Nudges() {
  const { suggestions: canSuggest } = useAgentsOn();
  const { user, org } = useCurrentUser();
  const announced = useAgentsStore((store) => store.announced);
  const announce = useAgentsStore((store) => store.announce);
  const notices = useAgentNotices();
  const suggestions = useAgentSuggestions(canSuggest && announced !== null);
  const seen = useSeeAgentNotice();
  const [putAway, setPutAway] = useState<readonly string[]>([]);
  const orgId = org?.id;
  const userId = user?.id;

  const arrived = (canSuggest && suggestions.data?.find(({ id }) => id === announced)) || null;
  const waiting = (notices.data ?? []).filter(({ id }) => !putAway.includes(id));
  const next = nextNudge(waiting, arrived);
  const id = next && nudgeId(next);
  // Read once, when the suggestion arrives: showing it is what uses up the day.
  const [allowed, setAllowed] = useState<string | null>(null);
  const suggestionId = next?.kind === 'suggestion' ? id : null;
  if (suggestionId !== null && allowed !== suggestionId && orgId && userId && !suggestedToday(orgId, userId)) setAllowed(suggestionId);
  const free = suggestionId === null || allowed === suggestionId;
  const shown = useQuietMoment(free ? id : null);

  useEffect(() => {
    if (shown && suggestionId !== null && orgId && userId) markSuggested(orgId, userId);
  }, [shown, suggestionId, orgId, userId]);

  if (!next || !id || !shown) return null;
  const away = () => {
    if (next.kind === 'suggestion') announce(null);
    else setPutAway((before) => [...before, ...(next.kind === 'notice' ? [next.notice.id] : next.notices.map((notice) => notice.id))]);
  };
  return (
    <NudgeCard
      key={id}
      nudge={next}
      onPutAway={away}
      onSeen={() => {
        if (next.kind === 'notice') seen.mutate(next.notice.id);
        else if (next.kind === 'handedOver') next.notices.forEach((notice) => seen.mutate(notice.id));
        away();
      }}
    />
  );
}
