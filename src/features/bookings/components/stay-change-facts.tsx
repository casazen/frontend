import type { ReactNode } from 'react';

export interface StayChangeFact {
  label: string;
  value: ReactNode;
}

export function StayChangeFacts({ rows }: { rows: readonly StayChangeFact[] }) {
  return (
    <dl className="grid gap-y-2.5 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="grid gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
