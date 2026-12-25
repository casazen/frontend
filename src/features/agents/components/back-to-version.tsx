import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { useRestoreAgentFlow } from '@/queries/agents.queries';
import { LINK_BUTTON } from './agent-looks';

/** The way back from a version CasaZen has just put to work. */
export function BackToVersion({ flowId, version, onDone }: { flowId: string; version: number; onDone: () => void }) {
  const { t } = useTranslation();
  const restore = useRestoreAgentFlow();
  const [asked, setAsked] = useState(false);
  return (
    <>
      <button type="button" className={LINK_BUTTON} aria-haspopup="dialog" onClick={() => setAsked(true)} data-testid="agent-back-to">{t('agents.notice.backTo', { number: version })}</button>
      <ConfirmationDialog
        open={asked}
        onOpenChange={setAsked}
        title={t('agents.versions.confirmTitle', { number: version })}
        description={t('agents.versions.confirmText')}
        confirmLabel={t('agents.notice.backTo', { number: version })}
        isLoading={restore.isPending}
        onConfirm={async () => {
          await restore.mutateAsync({ id: flowId, version });
          onDone();
        }}
      />
    </>
  );
}
