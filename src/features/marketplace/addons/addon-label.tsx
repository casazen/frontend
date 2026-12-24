import type { ReactNode } from 'react';

export function AddonLabel({ id, children }: { id?: string; children: ReactNode }) {
  return <h3 id={id} className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">{children}</h3>;
}
