import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

/** What a page hands to the Builder: a new job, or a change to a flow that is there. */
export interface AgentBuilderRequest {
  intent: 'new' | 'edit' | 'addStep' | 'addAgent' | 'askAuthor';
  flowId?: string;
  /** A conversation somebody else started, for example a colleague who asks to change a flow: it never mixes with the one of the reader. */
  requestId?: string;
  /** What the person already wrote elsewhere: the first field starts from it. */
  text?: string;
  /** Where the request comes from (`propertyId`, `bookingId`): only ids, never what a guest wrote. */
  context?: Record<string, string>;
  /** The same conversation moves here from «Chiedi a CasaZen»: nobody left it. */
  continues?: boolean;
}

export interface AgentBuilderProps {
  request: AgentBuilderRequest;
  onClose: () => void;
}

export interface AgentMemoryProps {
  /** «Aggiungi» is in the header of the page, its panel belongs to the tab. */
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
}

export interface AgentPortalProps {
  /** Without it a new site is connected. */
  connectionId?: string;
  /** «Siti collegati»: the site is looked at, even when it waits for something. */
  details?: boolean;
  onClose: () => void;
}

export interface AgentScreens {
  /** «Affida un lavoro», in the panel on the side. */
  builder?: LazyExoticComponent<ComponentType<AgentBuilderProps>>;
  memory?: LazyExoticComponent<ComponentType<AgentMemoryProps>>;
  suggestions?: LazyExoticComponent<ComponentType>;
  /** The access to the sites of others: its panel over any page, and the list of the sites in the rules. */
  portal?: LazyExoticComponent<ComponentType<AgentPortalProps>>;
  sites?: LazyExoticComponent<ComponentType>;
}

/** The screens that are ready. A tab or a button without its screen is not drawn, even with its flag on. */
export const AGENT_SCREENS: AgentScreens = {
  builder: lazy(() => import('./builder/builder-panel')),
  memory: lazy(() => import('./memory/memory-tab')),
  suggestions: lazy(() => import('./suggestions/suggestions-tab')),
  portal: lazy(() => import('./portals/portal-panel')),
  sites: lazy(() => import('./portals/sites-card')),
};

export function useAgentScreens(): AgentScreens {
  const { flags } = useFeatureFlags();
  return {
    builder: flags.agentBuilder ? AGENT_SCREENS.builder : undefined,
    memory: flags.agentMemory ? AGENT_SCREENS.memory : undefined,
    // A suggestion leads to the trial of a flow: without the Builder there would be nowhere to go.
    suggestions: flags.automationSuggestions && flags.agentBuilder ? AGENT_SCREENS.suggestions : undefined,
    portal: flags.agentBrowser ? AGENT_SCREENS.portal : undefined,
    sites: flags.agentBrowser ? AGENT_SCREENS.sites : undefined,
  };
}
