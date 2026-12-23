import { useRef, useState } from 'react';
import { Camera, Upload } from 'lucide-react';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

interface PhotoDropZoneProps {
  label: string;
  hint: string;
  phoneHint?: string;
  accept: string;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  testId: string;
}

/** Where photos are dropped or chosen. On a phone it opens the camera or the gallery. */
export function PhotoDropZone({ label, hint, phoneHint = hint, accept, disabled = false, onFiles, testId }: PhotoDropZoneProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const Icon = isPhone ? Camera : Upload;
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={cn(
          'flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-(--stone-400) bg-background p-4 text-center text-[13px] text-muted-foreground hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
          over && 'border-(--ink-800) bg-surface-2',
        )}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!disabled) onFiles(Array.from(event.dataTransfer.files));
        }}
        data-testid={`${testId}-button`}
      >
        <Icon aria-hidden="true" className="size-4" />
        <span className="font-semibold">{label}</span>
        <span>{isPhone ? phoneHint : hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        data-testid={testId}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
    </>
  );
}
