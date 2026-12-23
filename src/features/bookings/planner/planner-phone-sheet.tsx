import type { ReactNode } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export type PlannerPhoneSheetName = 'filters' | 'alerts';

interface PlannerPhoneSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  testId: string;
  footer: ReactNode;
  children: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
}

export function PlannerPhoneSheet({ open, onClose, title, testId, footer, children, onCloseAutoFocus }: PlannerPhoneSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus} className="planner-sheet" data-testid={testId}>
        <SheetHeader className="planner-sheet__head">
          <SheetTitle className="planner-sheet__title">{title}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">{children}</div>
        <div className="planner-sheet__footer">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
