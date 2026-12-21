import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import './stay-pages.css';

export function StayPageHead({ photo, title, subtitle, backHref, backLabel, children }: {
  photo?: string;
  title: string;
  subtitle?: ReactNode;
  backHref: string;
  backLabel: string;
  children?: ReactNode;
}) {
  return (
    <header className="sz-head" data-photo={photo ? true : undefined}>
      {photo && <img src={photo} alt="" referrerPolicy="no-referrer" decoding="async" />}
      <div className="sz-head-inner">
        <Link to={backHref} className="sz-head-back" aria-label={backLabel}><ChevronLeft aria-hidden="true" /></Link>
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
