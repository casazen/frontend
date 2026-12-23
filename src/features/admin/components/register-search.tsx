import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function RegisterSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="relative block w-full md:max-w-75">
      <span className="sr-only">{label}</span>
      <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input className="min-h-10 ps-9 pointer-coarse:min-h-11" type="search" placeholder={label} value={value} onChange={event => onChange(event.target.value)} />
    </label>
  );
}
