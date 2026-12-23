import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export const SEARCH_DEBOUNCE_MS = 350;

interface ListSearchBoxProps {
  label: string;
  placeholder: string;
  value: string;
  onCommit: (q: string) => void;
  className?: string;
}

export function ListSearchBox({ label, placeholder, value, onCommit, className }: ListSearchBoxProps) {
  const inputId = useId();
  const [draft, setDraft] = useState(value);
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setDraft(value);
      setSent(value);
    }
  }

  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    if (draft === sent) return;
    const timer = setTimeout(() => {
      setSent(draft);
      commit.current(draft);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, sent]);

  return (
    <form
      role="search"
      className={cn('relative min-w-0 flex-1 basis-60 md:max-w-md', className)}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (draft !== sent) {
          setSent(draft);
          onCommit(draft);
        }
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/60" aria-hidden="true" />
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Input
        id={inputId}
        type="search"
        name="q"
        value={draft}
        placeholder={placeholder}
        autoComplete="off"
        className="min-h-11 rounded-md bg-card pl-9"
        onChange={(event) => setDraft(event.target.value)}
      />
    </form>
  );
}
