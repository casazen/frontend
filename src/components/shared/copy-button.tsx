import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const Icon = copied ? Check : Copy;
  return (
    <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" aria-label={label} title={label} onClick={() => void copy()}>
      <Icon aria-hidden="true" className="size-4" />
    </Button>
  );
}
