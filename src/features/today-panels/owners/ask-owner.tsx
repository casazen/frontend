import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AskOwnerBody } from '@/api/owner-collaboration.api';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { useAskOwner } from '@/queries/use-owner-collaboration';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

export const OWNER_MESSAGE_MAX = 1000;

interface AskOwnerProps {
  name: string;
  title: string;
  question: AskOwnerBody;
  onBack: () => void;
}

/** The question to the owner, in the same panel: the words are on screen before they leave. */
export function AskOwner({ name, title, question, onBack }: AskOwnerProps) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const ask = useAskOwner();
  const [body, setBody] = useState(question.body);

  const send = () => void action.run(async () => {
    const answer = await ask.mutateAsync({ ...question, body: body.trim() });
    if (answer.alreadyAsked) {
      action.setError(t('panels.owner.alreadyAsked', { name }));
      return;
    }
    return { title: t('panels.owner.asked', { name }), body: t(answer.emailsQueued > 0 ? 'panels.owner.askedByEmail' : 'panels.owner.askedInPortal', { name }) };
  }, { fallback: t('panels.owner.askFailed') });

  return (
    <PanelFrame action={action} title={title} submitLabel={t('panels.owner.send', { name })} onSubmit={send} others={[{ label: t('panels.owner.back'), onClick: onBack }]}>
      <Field label={t('panels.owner.message', { name })}>
        <Textarea rows={6} maxLength={OWNER_MESSAGE_MAX} value={body} onChange={(event) => setBody(event.target.value)} data-panel-needed={body.trim() === '' ? '' : undefined} />
      </Field>
      <PanelNote>{t('panels.owner.where', { name })}</PanelNote>
    </PanelFrame>
  );
}
