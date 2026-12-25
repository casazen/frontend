import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FooterSlot } from '../builder/footer-slot';
import { AgentPanel } from '../components/agent-panel';

const TitleSlot = createContext<{ place: HTMLElement | null; onStage: () => void } | null>(null);

/** The panel stays put while its stages change: each one writes its title and its buttons in the places of the frame. */
export function PortalFrame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const started = useRef(false);
  // What the person was on is gone with the stage before: they start again from the new title. When the panel opens, the focus is already its own.
  const onStage = useCallback(() => {
    if (started.current) place?.focus();
    started.current = true;
  }, [place]);
  const slot = useMemo(() => ({ place, onStage }), [place, onStage]);
  return (
    <AgentPanel
      title={<span ref={setPlace} tabIndex={-1} className="block outline-none" />}
      onClose={onClose}
      testId="agent-portal"
      footer={<div ref={setFooter} className="flex w-full flex-wrap gap-2 *:h-auto *:min-h-11 *:whitespace-normal" />}
    >
      <TitleSlot value={slot}><FooterSlot value={footer}>{children}</FooterSlot></TitleSlot>
    </AgentPanel>
  );
}

export function StageTitle({ children }: { children: ReactNode }) {
  const slot = useContext(TitleSlot);
  const place = slot?.place;
  const onStage = slot?.onStage;
  useEffect(() => {
    if (place) onStage?.();
  }, [place, onStage]);
  return place ? createPortal(children, place) : null;
}
