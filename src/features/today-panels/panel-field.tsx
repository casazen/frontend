import { Field, type FieldProps } from '@/components/ui/field';

/** A labelled field; `needed` keeps the cursor and the outline on it until it is filled in. */
export function PanelField({ needed, ...field }: FieldProps & { needed?: boolean }) {
  return <div data-panel-needed={needed ? '' : undefined} className="min-w-0"><Field {...field} /></div>;
}
