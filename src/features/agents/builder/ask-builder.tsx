import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAgentsStore } from '../agents-store';
import { LINK_BUTTON } from '../components/agent-looks';
import { BuilderStage } from './builder-stage';
import { FooterSlot } from './footer-slot';
import { useBuilder } from './use-builder';
import { useBuilderTitle } from './use-builder-title';

interface AskBuilderProps {
  context: Record<string, string>;
  onBack: () => void;
  onClose: () => void;
}

/** The conversation of «Affida un lavoro» inside «Chiedi a CasaZen». Asking something else leaves it where it is. */
export default function AskBuilder({ context, onBack, onClose }: AskBuilderProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const builder = useBuilder({ intent: 'new', context });
  const title = useBuilderTitle(builder);
  const open = useAgentsStore((store) => store.open);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  const expand = () => {
    onClose();
    open({ kind: 'build', request: { intent: 'new', context, continues: true } });
  };

  return (
    <section aria-labelledby={titleId} className="space-y-4" data-testid="ask-builder">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 id={titleId} className="font-sans text-[17px] font-semibold tracking-normal wrap-anywhere">{title}</h3>
        <button type="button" className={LINK_BUTTON} disabled={builder.busy} onClick={onBack}>{t('agents.builder.askOther')}</button>
      </div>
      <FooterSlot value={slot}><BuilderStage builder={builder} onClose={onClose} onExpand={expand} /></FooterSlot>
      <div ref={setSlot} className="flex flex-wrap gap-2 border-t pt-3.5 *:min-h-11 empty:hidden" />
    </section>
  );
}
