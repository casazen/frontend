import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { sitePageById } from '../site-pages';
import type { ModuleId } from '../site-modules';

export function useModulePreview() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<ModuleId | null>(null);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);

  const link = (id: ModuleId) => ({
    href: `${sitePageById('features').path}#${id}`,
    'aria-haspopup': 'dialog' as const,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
      event.preventDefault();
      setSelected(id);
    },
  });
  return { link, dialog, selected: selected ?? 'ai', onClose: () => setSelected(null) };
}

export type Preview = ReturnType<typeof useModulePreview>;
