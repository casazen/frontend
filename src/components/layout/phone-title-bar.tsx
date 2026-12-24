import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function PhoneTitleBar({ bar, title, back, actions }: { bar: HTMLElement; title: string; back?: string | { to: string; label: string }; actions?: ReactNode }) {
  const { t } = useTranslation();
  const target = typeof back === 'string' ? { to: back, label: t('shared.back') } : back;
  return createPortal(
    <>
      {target ? (
        <Link to={target.to} aria-label={target.label} className="-ms-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {typeof back === 'string' ? <ArrowLeft className="size-5" aria-hidden="true" /> : <ChevronLeft className="size-[22px]" aria-hidden="true" />}
        </Link>
      ) : null}
      <h1 className="min-w-0 flex-1 truncate font-sans text-[17px] font-semibold tracking-normal">{title}</h1>
      {actions}
    </>,
    bar,
  );
}
