import { useContext, useEffect } from 'react';
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';

interface PanelLeaveGuardProps {
  dirty: boolean;
  /** Closing the panel itself was asked. */
  asking: boolean;
  onStay: () => void;
  onLeave: () => void;
}

function LeaveDialog({ open, onStay, onLeave }: { open: boolean; onStay: () => void; onLeave: () => void }) {
  const { t } = useTranslation();
  return (
    <ConfirmationDialog open={open} onOpenChange={(next) => { if (!next) onStay(); }} title={t('panels.frame.leave.title')} description={t('panels.frame.leave.body')}
      confirmLabel={t('panels.frame.leave.go')} cancelLabel={t('panels.frame.leave.stay')} variant="destructive" onConfirm={onLeave} />
  );
}

function RouteGuard({ dirty, onLeave }: Pick<PanelLeaveGuardProps, 'dirty' | 'onLeave'>) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  return (
    <LeaveDialog open={blocker.state === 'blocked'} onStay={() => { if (blocker.state === 'blocked') blocker.reset(); }}
      onLeave={() => { if (blocker.state === 'blocked') { blocker.proceed(); onLeave(); } }} />
  );
}

/** What was typed is never thrown away in silence: not by closing, not by a link, not by the back button. */
export function PanelLeaveGuard({ dirty, asking, onStay, onLeave }: PanelLeaveGuardProps) {
  const router = useContext(UNSAFE_DataRouterContext);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  return (
    <>
      <LeaveDialog open={asking} onStay={onStay} onLeave={onLeave} />
      {router ? <RouteGuard dirty={dirty} onLeave={onLeave} /> : null}
    </>
  );
}
