import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DetailPositionProps {
  /** Where the shown row is, e.g. «Ospiti · 3 di 120». */
  label: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious?: () => void;
  onNext?: () => void;
  testId: string;
}

/** The head of a panel opened from a list: where the row is in the list, with the arrows to the previous and the next one. */
export function DetailPosition({ label, previousLabel, nextLabel, onPrevious, onNext, testId }: DetailPositionProps) {
  return (
    <div className="flex items-center gap-1">
      <p className="flex-1 text-sm text-muted-foreground" data-testid={`${testId}-position`}>
        {label}
      </p>
      <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!onPrevious} onClick={onPrevious} aria-label={previousLabel} data-testid={`${testId}-previous`}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!onNext} onClick={onNext} aria-label={nextLabel} data-testid={`${testId}-next`}>
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}
