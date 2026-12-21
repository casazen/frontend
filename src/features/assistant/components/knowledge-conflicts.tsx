import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { assistantProblemMessage, hoursInput } from '@/features/assistant/lib/assistant-model';
import { houseGuidePath } from '@/features/properties/properties-paths';
import { useResolveKnowledgeConflict } from '@/queries/use-assistant-settings';
import type { KnowledgeConflict, KnowledgeSide } from '@/types/assistant-settings.types';

const KNOWN_CODES = ['check_in_time', 'check_out_time', 'parking_cost'] as const;

type KnownCode = (typeof KNOWN_CODES)[number];

const knownCode = (code: string): KnownCode | null => (KNOWN_CODES as readonly string[]).includes(code) ? (code as KnownCode) : null;

interface KnowledgeConflictsProps {
  propertyId: string;
  conflicts: readonly KnowledgeConflict[];
  canEdit: boolean;
  headingLevel: 'h3' | 'h4';
}

/**
 * Where the listing and the house guide disagree. The assistant does not choose between them: until the host says which value is right it writes drafts that leave the
 * answer to the host and never sends one alone on that topic. A proposal applies the value the host keeps to the other source; a disagreement without one (the parking)
 * is fixed by hand where the wrong value is.
 */
export function KnowledgeConflicts({ propertyId, conflicts, canEdit, headingLevel: Heading }: KnowledgeConflictsProps) {
  const { t } = useTranslation();
  const resolve = useResolveKnowledgeConflict();
  if (conflicts.length === 0) return null;

  const keep = (code: string, side: KnowledgeSide) => resolve.mutate({ propertyId, code, keep: side });

  return (
    <section className="space-y-3" aria-labelledby="assistant-conflicts-title" data-testid="assistant-conflicts">
      <Heading id="assistant-conflicts-title" className="flex items-center gap-2 text-base font-semibold">
        <AlertTriangle aria-hidden="true" className="size-4 text-[color:var(--color-warning-foreground,#8a5a00)]" />
        {t('assistant.conflicts.title')}
      </Heading>
      <p className="break-words text-sm text-foreground/70">{t('assistant.conflicts.help')}</p>
      <ul className="space-y-3">
        {conflicts.map((conflict) => {
          const code = knownCode(conflict.code);
          const listingValue = code === 'parking_cost' ? t(`assistant.conflicts.parkingValue.${conflict.listingValue === 'FreeParking' ? 'free' : 'paid'}`) : conflict.listingValue;
          const listingProposal = conflict.listingProposal ? hoursInput(conflict.listingProposal) : null;
          return (
            <li key={conflict.code} className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/60 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/30" data-testid="assistant-conflict" data-code={conflict.code}>
              <p className="font-medium">{t(code ? `assistant.conflicts.subject.${code}` : 'assistant.conflicts.subject.other')}</p>
              <dl className="grid gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-foreground/70">{t('assistant.conflicts.listing')}</dt>
                  <dd className="break-words font-medium" data-testid="assistant-conflict-listing">{listingValue}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-foreground/70">{t('assistant.conflicts.guide')}</dt>
                  <dd className="whitespace-pre-wrap break-words font-medium" data-testid="assistant-conflict-guide">{conflict.guideValue}</dd>
                </div>
              </dl>
              <p className="font-medium">{t('assistant.conflicts.question')}</p>
              {canEdit ? (
                <div className="flex flex-wrap gap-2">
                  {conflict.guideProposal !== null ? (
                    <Button type="button" variant="outline" className="min-h-11 whitespace-normal text-start" disabled={resolve.isPending} onClick={() => keep(conflict.code, 'Listing')} data-testid="assistant-conflict-keep-listing">
                      {t('assistant.conflicts.keepListing', { text: conflict.guideProposal })}
                    </Button>
                  ) : null}
                  {listingProposal !== null ? (
                    <Button type="button" variant="outline" className="min-h-11 whitespace-normal text-start" disabled={resolve.isPending} onClick={() => keep(conflict.code, 'Guide')} data-testid="assistant-conflict-keep-guide">
                      {t('assistant.conflicts.keepGuide', { time: listingProposal })}
                    </Button>
                  ) : null}
                  {conflict.guideProposal === null && listingProposal === null ? (
                    <>
                      <Button type="button" variant="outline" className="min-h-11" asChild>
                        <Link to={`/app/short-rent/properties/${encodeURIComponent(propertyId)}/edit`}>{t('assistant.conflicts.fixListing')}</Link>
                      </Button>
                      <Button type="button" variant="outline" className="min-h-11" asChild>
                        <Link to={houseGuidePath(propertyId, 'parking')}>{t('assistant.conflicts.fixGuide')}</Link>
                      </Button>
                    </>
                  ) : null}
                </div>
              ) : (
                <p className="text-foreground/70">{t('assistant.conflicts.readOnly')}</p>
              )}
            </li>
          );
        })}
      </ul>
      {resolve.isError ? (
        <Alert variant="danger" role="alert" data-testid="assistant-conflict-error">
          {assistantProblemMessage(resolve.error, t) ?? t('assistant.conflicts.failed')}
        </Alert>
      ) : null}
    </section>
  );
}
