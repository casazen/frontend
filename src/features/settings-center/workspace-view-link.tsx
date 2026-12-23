import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceViewDialog } from '@/components/layout/workspace-view-dialog';
import { workspaceViewKey } from '@/components/layout/app-shell-context';
import { useWorkspace } from '@/hooks/use-workspace';
import { useCurrentUser } from '@/queries/use-users';
import { pickSettingsContext } from './settings-context';

/** Impostazioni is framed by the administration, but the view to personalize is the one of the area the user works in. */
export function WorkspaceViewLink() {
  const { t } = useTranslation();
  const { contexts, activeContext } = useWorkspace();
  const { org, user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const area = pickSettingsContext(contexts.map((item) => item.contextKey), activeContext);
  if (!user?.id || !area) return null;
  const viewKey = workspaceViewKey(user.id, org?.id ?? null, area);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full px-4 py-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="block font-semibold">{t('settingsCenter.personal.workspace')}</span>
        <span className="block text-xs text-muted-foreground">{t('settingsCenter.personal.workspaceHint')}</span>
      </button>
      {open && <WorkspaceViewDialog key={viewKey} viewKey={viewKey} contextKey={area} onClose={() => setOpen(false)} />}
    </>
  );
}
