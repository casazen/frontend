import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FilterSearchInput } from '@/components/shared/filter-row';

const SEARCH_DEBOUNCE_MS = 350;

interface ListSearchBoxProps {
  label: string;
  placeholder: string;
  value: string;
  onCommit: (q: string) => void;
  className?: string;
}

export function ListSearchBox({ label, placeholder, value, onCommit, className }: ListSearchBoxProps) {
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
      className={className}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (draft !== sent) {
          setSent(draft);
          onCommit(draft);
        }
      }}
    >
      <FilterSearchInput label={label} name="q" value={draft} placeholder={placeholder} onChange={(event) => setDraft(event.target.value)} />
    </form>
  );
}
