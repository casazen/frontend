import { useContext, useState } from 'react';
import { Compass, MessageCircleQuestion, Search, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCommandPalette } from '@/components/shared/command-palette/command-palette-context';
import { searchPlaceholderKey } from '@/components/shared/command-palette/search-placeholder';
import type { AppContextKey } from '@/config/route-manifest';
import { AskContext } from '@/features/assistant/ask/ask-context';
import { useUiStore } from '@/store/ui-store';
import { useAppShell } from './app-shell-context';
import { NAV_LIST, NAV_LIST_ROW, NAV_LIST_TILE } from './nav-list-styles';
import { WorkspaceViewDialog } from './workspace-view-dialog';

/** In «Altro», what the top bar of a phone leaves out where it holds only the title of the page and the bell. */
export function SheetTools({ contextKey, onNavigate }: { contextKey: AppContextKey; onNavigate: () => void }) {
  const { t } = useTranslation();
  const palette = useCommandPalette();
  const ask = useContext(AskContext);
  const shell = useAppShell();
  const [customizing, setCustomizing] = useState(false);
  const openGuide = useUiStore((state) => state.setGuideOpen);

  // The sheet goes away with the row that was tapped: the focus comes back to «Altro».
  const opener = () => document.querySelector<HTMLElement>('[data-more-trigger]');
  const run = (open: () => void) => () => {
    onNavigate();
    open();
  };
  const rows: { id: string; label: string; icon: LucideIcon; onClick: () => void }[] = [
    { id: 'search', label: t(searchPlaceholderKey(contextKey)), icon: Search, onClick: run(() => palette.open(opener())) },
    ...(ask ? [{ id: 'ask', label: t('ask.title'), icon: MessageCircleQuestion, onClick: run(() => ask.open({ intent: 'search' }, opener() ?? document.body)) }] : []),
    { id: 'guide', label: t('guide.button'), icon: Compass, onClick: run(() => openGuide(true)) },
    ...(shell?.viewKey ? [{ id: 'view', label: t('workspaceView.title'), icon: SlidersHorizontal, onClick: () => setCustomizing(true) }] : []),
  ];

  return (
    <>
    <ul className={NAV_LIST} data-testid="sheet-tools">
      {rows.map(({ id, label, icon: Icon, onClick }) => (
        <li key={id}>
          <button type="button" aria-haspopup="dialog" onClick={onClick} className={NAV_LIST_ROW} data-testid={`sheet-${id}`}>
            <span className={NAV_LIST_TILE}><Icon className="size-4" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1 break-words">{label}</span>
          </button>
        </li>
      ))}
    </ul>
    {customizing && shell?.viewKey ? <WorkspaceViewDialog key={shell.viewKey} viewKey={shell.viewKey} contextKey={shell.contextKey} onClose={() => setCustomizing(false)} /> : null}
    </>
  );
}
