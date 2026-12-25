import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { supportConfig } from '@/config/support.config';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  title: string;
  /** What to know meanwhile, in place of the message of the error. */
  description?: string;
  error?: unknown;
  onRetry?: () => void;
  /**
   * Under the retry button, how to reach support when the problem persists: the e-mail of the build configuration
   * (`VITE_SUPPORT_EMAIL`). Nothing is shown without one: a phone number or a chat is never made up.
   */
  showSupport?: boolean;
  /** Without its own frame, inside a card that already has one. */
  bare?: boolean;
  testId?: string;
}

/**
 * Error of a failed load: an API error is never shown as an empty list or an endless spinner (SU-06, A4-25). Announced to
 * screen readers (`role="alert"`) and offers a retry.
 */
export function ErrorState({ title, description, error, onRetry, showSupport = false, bare = false, testId = 'error-state' }: ErrorStateProps) {
  const { t } = useTranslation();
  const detail = description ?? (error === undefined ? undefined : getProblemMessage(error, t));
  const supportEmail = showSupport ? supportConfig.email : null;

  return (
    <div
      role="alert"
      data-testid={testId}
      className={cn('flex flex-col items-center justify-center gap-2 px-6 py-8 text-center', !bare && 'rounded-xl border border-border bg-card')}
    >
      <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-md bg-danger-soft text-danger-foreground"><AlertTriangle className="size-4" /></span>
      <p className="font-semibold">{title}</p>
      {detail && <p className="max-w-md text-sm text-muted-foreground">{detail}</p>}
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden="true" />
          {t('shared.errorState.retry')}
        </Button>
      )}
      {supportEmail && (
        <p className="max-w-md break-words text-sm text-muted-foreground">
          {t('shared.errorState.supportWithEmail')}{' '}
          <a className="font-medium text-foreground underline underline-offset-4" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
        </p>
      )}
    </div>
  );
}
