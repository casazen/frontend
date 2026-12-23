import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function StaffPhoneBar({ bar, title, back, actions }: { bar: HTMLElement; title: string; back?: string; actions?: ReactNode }) {
  const { t } = useTranslation();
  return createPortal(
    <>
      {back ? (
        <Link to={back} aria-label={t('shared.back')} className="-ms-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
      ) : null}
      <h1 className="min-w-0 flex-1 truncate font-sans text-[17px] font-semibold tracking-normal">{title}</h1>
      {actions}
    </>,
    bar,
  );
}
