import { useId, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Plus, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSuggestGuestInterests } from '@/queries/campaigns';
import type { GuestInterestSuggestion } from '@/types/campaign.types';
import { MarketingError } from './MarketingInputs';
import { INTEREST_KEYS, includesInterest, interestIcon, interestLabel, interestOfText, sameInterest } from './guest-category-labels';

const MAX_INTERESTS = 50;
const MAX_INTEREST_LENGTH = 40;

const CHIP = 'inline-flex max-w-full items-center gap-1.5 rounded-full text-sm font-medium ring-1 ring-inset';
const TAP_CHIP = `${CHIP} min-h-9 bg-card px-3 ring-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11`;

interface GuestInterestsEditorProps {
  profileId: string;
  interests: string[];
  dismissed: string[];
  storedSuggestions: string[];
  aiEnabled: boolean;
  onInterestsChange: (interests: string[]) => void;
  onDismissedChange: (dismissed: string[]) => void;
}

export function GuestInterestsEditor({
  profileId,
  interests,
  dismissed,
  storedSuggestions,
  aiEnabled,
  onInterestsChange,
  onDismissedChange,
}: GuestInterestsEditorProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState('');
  const [duplicate, setDuplicate] = useState(false);
  const [answer, setAnswer] = useState<GuestInterestSuggestion | null>(null);
  const suggest = useSuggestGuestInterests(profileId);
  const name = (interest: string) => interestLabel(t, i18n, interest);
  const full = interests.length >= MAX_INTERESTS;

  const suggestions = (answer?.suggestedInterests ?? storedSuggestions).filter(
    (interest) => !includesInterest(dismissed, interest) && !includesInterest(interests, interest),
  );
  const quick = INTEREST_KEYS.filter((key) => !includesInterest(interests, key));

  const add = (interest: string) => {
    if (full || includesInterest(interests, interest)) return;
    onInterestsChange([...interests, interest]);
    if (includesInterest(dismissed, interest)) onDismissedChange(dismissed.filter((item) => !sameInterest(item, interest)));
  };

  const addTyped = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    const interest = interestOfText(t, draft);
    if (includesInterest(interests, interest)) {
      setDuplicate(true);
      return;
    }
    add(interest);
    setDraft('');
  };

  return (
    <section aria-labelledby={titleId} className="space-y-3">
      <h3 id={titleId} className="font-semibold">
        {t('marketingStudio.fields.interests')}
      </h3>

      {interests.length === 0 ? (
        <p className="text-sm text-foreground/70" data-testid="guest-interests-empty">
          {t('marketingHub.guestCategories.interests.empty')}
        </p>
      ) : (
        <ul role="list" aria-labelledby={titleId} className="flex flex-wrap gap-2" data-testid="guest-interests">
          {interests.map((interest) => {
            const Icon = interestIcon(interest);
            return (
              <li key={interest} className={`${CHIP} bg-primary-soft py-1 pl-3 pr-1 ring-border`}>
                <Icon aria-hidden="true" className="size-4 shrink-0 text-primary-text" />
                <span className="min-w-0 break-words">{name(interest)}</span>
                <button
                  type="button"
                  aria-label={t('marketingHub.guestCategories.interests.remove', { name: name(interest) })}
                  onClick={() => onInterestsChange(interests.filter((item) => item !== interest))}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-foreground/70 hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!full && quick.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground/80">{t('marketingHub.guestCategories.interests.quick')}</p>
          <div role="group" aria-label={t('marketingHub.guestCategories.interests.quick')} className="flex flex-wrap gap-2">
            {quick.map((key) => {
              const Icon = interestIcon(key);
              return (
                <button key={key} type="button" onClick={() => add(key)} className={TAP_CHIP} data-testid={`guest-interest-add-${key}`}>
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-foreground/70" />
                  {name(key)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {!full ? (
        <form onSubmit={addTyped} className="space-y-1" data-testid="guest-interest-form">
          <label htmlFor={inputId} className="text-sm font-medium text-foreground/80">
            {t('marketingHub.guestCategories.interests.addLabel')}
          </label>
          <div className="flex gap-2">
            <Input
              id={inputId}
              className="min-w-0"
              value={draft}
              maxLength={MAX_INTEREST_LENGTH}
              autoComplete="off"
              placeholder={t('marketingHub.guestCategories.interests.addPlaceholder')}
              aria-invalid={duplicate || undefined}
              aria-describedby={duplicate ? errorId : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setDuplicate(false);
              }}
            />
            <Button type="submit" variant="outline" disabled={!draft.trim()}>
              <Plus aria-hidden="true" className="size-4" />
              {t('marketingHub.guestCategories.interests.add')}
            </Button>
          </div>
          {duplicate ? (
            <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm text-danger-foreground">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0">{t('marketingHub.guestCategories.interests.duplicate')}</span>
            </p>
          ) : null}
        </form>
      ) : null}

      {aiEnabled || suggestions.length > 0 ? (
        <div className="space-y-3 rounded-2xl bg-primary-soft/60 p-4 ring-1 ring-inset ring-border" data-testid="guest-interests-ai">
          {aiEnabled ? (
            <div className="space-y-1.5">
              <Button
                type="button"
                variant="soft"
                className="bg-card"
                loading={suggest.isPending}
                onClick={() => {
                  setAnswer(null);
                  suggest.mutate(undefined, { onSuccess: setAnswer });
                }}
                data-testid="guest-interests-suggest"
              >
                <Sparkles aria-hidden="true" className="size-4" />
                {t('marketingStudio.suggestInterests')}
              </Button>
              <p className="flex items-start gap-1.5 text-xs text-foreground/70">
                <ShieldCheck aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                <span className="min-w-0">{t('marketingHub.guestCategories.ai.privacy')}</span>
              </p>
            </div>
          ) : null}

          {suggest.isPending ? (
            <p role="status" className="flex items-center gap-2 text-sm font-medium" data-testid="guest-interests-reading">
              <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
              {t('marketingHub.guestCategories.ai.working')}
            </p>
          ) : (
            <SuggestionOutcome answer={answer} hasSuggestions={suggestions.length > 0} />
          )}

          {!suggest.isPending && suggestions.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles aria-hidden="true" className="size-4 text-primary-text" />
                {t('marketingHub.guestCategories.ai.suggested')}
              </p>
              <ul role="list" className="space-y-2" data-testid="guest-interest-suggestions">
                {suggestions.map((interest) => {
                  const Icon = interestIcon(interest);
                  return (
                    <li key={interest} className="flex flex-wrap items-center gap-2 rounded-xl bg-card p-2 pl-3 ring-1 ring-inset ring-border">
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-primary-text" />
                      <span className="min-w-0 flex-1 break-words font-medium">{name(interest)}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="soft"
                        aria-label={t('marketingHub.guestCategories.ai.acceptLabel', { name: name(interest) })}
                        onClick={() => add(interest)}
                      >
                        <Plus aria-hidden="true" className="size-4" />
                        {t('marketingHub.guestCategories.ai.accept')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={t('marketingHub.guestCategories.ai.dismissLabel', { name: name(interest) })}
                        onClick={() => onDismissedChange([...dismissed, interest])}
                      >
                        <X aria-hidden="true" className="size-4" />
                        {t('marketingHub.guestCategories.ai.dismiss')}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <MarketingError error={suggest.error} />
        </div>
      ) : null}
    </section>
  );
}

function SuggestionOutcome({ answer, hasSuggestions }: { answer: GuestInterestSuggestion | null; hasSuggestions: boolean }) {
  const { t } = useTranslation();
  if (!answer) return null;
  const text =
    answer.outcome === 'noTexts'
      ? t('marketingHub.guestCategories.ai.noTexts')
      : answer.outcome === 'noSignals'
        ? t('marketingHub.guestCategories.ai.noSignals', { count: answer.textsRead })
        : answer.outcome === 'noneJustified'
          ? t('marketingHub.guestCategories.ai.noneJustified')
          : answer.outcome === 'alreadyKnown'
            ? t('marketingHub.guestCategories.ai.alreadyKnown')
            : hasSuggestions
              ? null
              : t('marketingHub.guestCategories.ai.allHandled');
  if (!text) return null;
  return (
    <Alert variant="info" data-testid={`guest-interests-outcome-${answer.outcome}`}>
      {text}
    </Alert>
  );
}
