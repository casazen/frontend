import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceViewDialog } from '@/components/layout/workspace-view-dialog';
import { useAppShell } from '@/components/layout/app-shell-context';

export function WorkspaceViewLink() {
  const { t } = useTranslation();
  const shell = useAppShell();
  const [open, setOpen] = useState(false);
  if (!shell?.viewKey) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full rounded-lg px-2 py-2 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block font-semibold">{t('settingsCenter.personal.workspace')}</span>
        <span className="block text-muted-foreground">{t('settingsCenter.personal.workspaceHint')}</span>
      </button>
      {open && <WorkspaceViewDialog key={shell.viewKey} viewKey={shell.viewKey} contextKey={shell.contextKey} onClose={() => setOpen(false)} />}
    </>
  );
}
