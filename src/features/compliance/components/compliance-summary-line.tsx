import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CircleAlert, Clock3, CircleHelp } from 'lucide-react';
import { NoteLine } from '@/features/dashboard/components/note-line';
import type { NoteTone, RowNote } from '@/features/dashboard/lib/home-model';
import type { LightState, LightSummary } from '../lib/compliance-light';

const COMPLIANCE_PATH = '/app/short-rent/compliance';

interface ComplianceSummaryLineProps {
  lights: LightSummary;
  filter?: LightState;
  onFilter?: (state?: LightState) => void;
  variant?: 'page' | 'home';
}

function toneOf(lights: LightSummary): NoteTone {
  if (lights.needs === 0) return 'success';
  if (lights.red > 0) return 'danger';
  if (lights.yellow > 0) return 'warning';
  return 'info';
}

/**
 * "Sono in regola?" in one line (NF-52): «Tutto in regola» when nothing needs attention, otherwise «N cose da fare» with what the lights
 * say («3 da sistemare, 2 in corso»). Everything is counted from the lights the API sends: an item with no light is never in order, it
 * is «da verificare» and counts as something to do. The icon and the words say it, the color is never the only signal.
 *
 * «Tutto in regola» is green, and green is only ever what the server proves: when no item carries a light (an older server, or the traffic
 * light off) an empty list says nothing about what nobody evaluated (ISTAT, the tourist tax, the receipts, the identity), so the line is
 * left out, as it was before the lights.
 */
export function ComplianceSummaryLine({ lights, variant = 'page', filter, onFilter }: ComplianceSummaryLineProps) {
  const { t } = useTranslation();
  if (lights.needs === 0 && !lights.lightsOn) return null;

  const todo = t('compliance.summary.line.todo', { count: lights.needs });
  const parts = [
    lights.red > 0 ? t('compliance.summary.line.red', { count: lights.red }) : null,
    lights.yellow > 0 ? t('compliance.summary.line.yellow', { count: lights.yellow }) : null,
    lights.unknown > 0 ? t('compliance.summary.line.unknown', { count: lights.unknown }) : null,
  ].filter((part): part is string => part !== null);
  const text =
    lights.needs === 0
      ? t('compliance.summary.line.allClear')
      : variant === 'page' && parts.length > 1
        ? t('compliance.summary.line.withDetail', { todo, what: parts.join(', ') })
        : todo;
  const note: RowNote = { text, tone: toneOf(lights) };

  if (variant === 'page') {
    const counts = [
      ['red', CircleAlert, lights.red, 'compliance.summary.line.red'],
      ['yellow', Clock3, lights.yellow, 'compliance.summary.line.yellow'],
      ['unknown', CircleHelp, lights.unknown + lights.unlisted, 'compliance.summary.line.unknown'],
    ] as const;
    const selectable = onFilter && counts.filter(([, , count]) => count > 0).length > 1;
    return (
      <div data-testid="compliance-summary-line" data-tone={note.tone} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-y py-2">
        <h2 className="text-base font-semibold">{lights.needs ? todo : text}</h2>
        <ul className="flex flex-wrap items-center gap-x-3 text-sm">
          {counts.map(([state, Icon, count, key]) => {
            if (!count) return null;
            const label = <><Icon aria-hidden="true" className="size-4" />{t(key, { count })}</>;
            return <li key={state}>{selectable ? (
              <button type="button" aria-pressed={filter === state} onClick={() => onFilter(filter === state ? undefined : state)}
                className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-foreground aria-pressed:text-background">
                {label}
              </button>
            ) : <span className="inline-flex min-h-8 items-center gap-2">{label}</span>}</li>;
          })}
          {filter && <li><button type="button" onClick={() => onFilter?.()} className="min-h-11 font-medium text-primary-text underline">{t('listView.clear')}</button></li>}
        </ul>
      </div>
    );
  }

  return (
    <div data-testid="home-compliance-line" data-tone={note.tone} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <NoteLine note={note} />
      <Link
        to={COMPLIANCE_PATH}
        className="inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm font-medium text-primary-text underline-offset-2 outline-hidden ring-offset-background hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        data-testid="home-compliance-all"
      >
        {t('compliance.cockpit.openAll')}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}
