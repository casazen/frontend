import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

export interface PanelAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  pending?: boolean;
}

interface Props {
  main?: PanelAction;
  /** Next to the main one: the outcome to download. */
  direct?: readonly PanelAction[];
  more?: readonly PanelAction[];
  /** The foot of the panel, where the main action is repeated: it is the same button, with the same state. */
  footerSlot?: HTMLElement | null;
}

export function PlatformPanelActions({ main, direct = [], more = [], footerSlot }: Props) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rows = isPhone ? [...direct, ...more] : more;

  const button = ({ label, icon: Icon, onSelect, pending }: PanelAction, variant: 'ink' | 'outline', className?: string) => (
    <Button key={label} type="button" size="sm" variant={variant} className={className} loading={pending} onClick={onSelect}>
      {variant === 'outline' && !pending ? <Icon className="size-4" aria-hidden="true" /> : null}{label}
    </Button>
  );

  return (
    <>
      {isPhone ? (main && !footerSlot ? button(main, 'ink', 'w-full') : null) : main || direct.length || more.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {main ? button(main, 'ink') : null}
          {direct.map((action) => button(action, 'outline'))}
          {more.length ? (
            <Button type="button" size="sm" variant="outline" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
              <ChevronDown className={cn('size-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden="true" />
              {t('admin.billing.moreActions')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {rows.length > 0 && (isPhone || open) ? (
        <ul id={listId} role="list" className={isPhone ? 'divide-y' : 'rounded-lg border p-1.5'}>
          {rows.map(({ id, label, icon: Icon, onSelect, pending }) => (
            <li key={id}>
              <button type="button" disabled={pending} onClick={onSelect}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-start text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 pointer-coarse:min-h-11 max-md:min-h-12 max-md:px-1 max-md:text-[15px]">
                <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {main && footerSlot ? createPortal(button(main, 'ink', 'max-md:min-h-12 max-md:w-full'), footerSlot) : null}
    </>
  );
}

/** «Chiudi» and the place of the main action. On a phone the sheet has its own close button, so the action stands alone. */
export function PlatformPanelFooter({ onClose, slotRef }: { onClose: () => void; slotRef: (element: HTMLElement | null) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Button type="button" size="sm" variant="outline" className="me-auto max-md:me-0 max-md:min-h-11 max-md:[&:has(+*>*)]:hidden" onClick={onClose}>{t('shared.close')}</Button>
      <div ref={slotRef} className="contents" />
    </>
  );
}
