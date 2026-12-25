import { useState } from 'react';
import type { AgentBuilderProps } from '../agents-screens';
import { AgentPanel } from '../components/agent-panel';
import { BuilderStage } from './builder-stage';
import { FooterSlot } from './footer-slot';
import { useBuilder } from './use-builder';
import { useBuilderTitle } from './use-builder-title';

/** «Affida un lavoro», in the panel on the side. Closed with the X it stays where it was; «Annulla» drops the request. */
export default function BuilderPanel({ request, onClose }: AgentBuilderProps) {
  const builder = useBuilder(request);
  const title = useBuilderTitle(builder);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const withoutButtons = builder.stage === 'opening' || (builder.stage === 'start' && request.intent === 'new');

  return (
    <AgentPanel
      title={title}
      busy={builder.busy}
      onClose={onClose}
      testId="agent-builder"
      footer={withoutButtons ? undefined : <div ref={setSlot} className="flex w-full flex-wrap gap-2 *:min-h-11" />}
    >
      <FooterSlot value={slot}><BuilderStage builder={builder} onClose={onClose} /></FooterSlot>
    </AgentPanel>
  );
}
