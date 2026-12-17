import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export type StayChecklistState = 'done' | 'todo' | 'urgent' | 'waiting';

export interface StayChecklistItem {
  key: string;
  label: string;
  hint?: string;
  href?: string;
  state: StayChecklistState;
}

export function StayChecklist({ title, progress, items }: {
  title: string;
  progress: (done: number, total: number) => string;
  items: readonly StayChecklistItem[];
}) {
  if (items.length === 0) return null;
  const done = items.filter((item) => item.state === 'done').length;
  return (
    <section className="stay-checklist" aria-labelledby="stay-checklist-title" data-testid="guest-stay-checklist">
      <header>
        <h2 id="stay-checklist-title">{title}</h2>
        <p>{progress(done, items.length)}</p>
        <progress value={done} max={items.length} aria-hidden="true" />
      </header>
      <ol>
        {items.map((item, index) => {
          const body = <>
            <span className="stay-checklist-mark" aria-hidden="true">{item.state === 'done' ? <Check /> : index + 1}</span>
            <span className="stay-checklist-text">
              <strong>{item.label}</strong>
              {item.hint && <small>{item.hint}</small>}
            </span>
            {item.href && item.state !== 'done' && <ChevronRight aria-hidden="true" />}
          </>;
          return (
            <li key={item.key} data-state={item.state} data-testid={`guest-checklist-${item.key}`}>
              {item.href && item.state !== 'done' ? <Link to={item.href}>{body}</Link> : <div>{body}</div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
