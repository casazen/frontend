import type { ReactNode } from 'react';

/** A list in one box, each row with its buttons at the end; on a phone every row is a card and the buttons share the width. */
export function ActionRows({ children }: { children: ReactNode }) {
  return <ul role="list" className="divide-y divide-(--stone-100) rounded-lg md:border md:bg-card max-md:space-y-3 max-md:divide-y-0">{children}</ul>;
}

export function ActionRow({ title, detail, children, testId }: { title: string; detail?: ReactNode; children?: ReactNode; testId?: string }) {
  return (
    <li data-testid={testId} className="flex items-center gap-4 px-5 py-3.5 max-md:flex-wrap max-md:gap-2 max-md:rounded-lg max-md:border max-md:bg-card max-md:p-3.5">
      <div className="min-w-0 flex-1 max-md:basis-full">
        <p className="text-[15px] font-semibold wrap-anywhere">{title}</p>
        {detail ? <p className="text-[13px] text-(--stone-600) wrap-anywhere max-md:text-(--stone-700)">{detail}</p> : null}
      </div>
      {children ? <div className="flex shrink-0 gap-4 *:min-h-11 empty:hidden max-md:w-full max-md:gap-2 max-md:*:flex-1">{children}</div> : null}
    </li>
  );
}
