import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ComplianceLight } from '@/features/compliance/components/compliance-light';
import { reasonText } from '@/features/compliance/lib/compliance-light';
import { stayLinesOf, type ComplianceLine } from '@/features/compliance/lib/compliance-lines';
import { lightsOf, useComplianceLights } from '@/features/compliance/use-compliance';
import { IdentityReviewAction } from '@/features/verification/components/identity-review-dialog';
import { reviewPhotosOn } from '@/features/verification/lib/review-photos';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { useIdentityEvidence, useRequestNewPhoto } from '@/queries/verification';

const VERIFICATIONS_PATH = '/app/short-rent/verifications';
const OPERATOR_DECISION = 'operator_decision_required';

// The guest verifies the identity inside the check-in form, before sending it; once the form is sent only a new link opens the step again.
function linkClosed(line: ComplianceLine, submitted: boolean): boolean {
  return submitted && line.state === 'red' && line.reason !== OPERATOR_DECISION;
}

function fromLink(line: ComplianceLine, submitted: boolean): boolean {
  return !submitted && line.state !== 'green' && line.reason !== OPERATOR_DECISION;
}

export function BookingIdentityStatus({ bookingId, guestName }: { bookingId: string; guestName?: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const lights = useComplianceLights(hasPermission('short-rent', 'booking.read'));
  const summary = lightsOf(lights);
  const line = useMemo(() => stayLinesOf(summary, bookingId).find((candidate) => candidate.action === 'VerifyIdentity'), [summary, bookingId]);
  const { data: session } = useBookingCheckInSession(bookingId);
  const mayDecide = hasPermission('short-rent', 'verification.decision');
  const awaitsDecision = line?.reason === OPERATOR_DECISION && mayDecide;
  const evidence = useIdentityEvidence(bookingId, awaitsDecision && reviewPhotosOn(flags));
  const requestPhoto = useRequestNewPhoto();

  if (!line) return null;

  const submitted = session?.status === 'Completo' || session?.status === 'AlloggiatiInviato';
  const reason = reasonText(line.reason, line.state, { t, exists: (key) => i18n.exists(key) });
  const closed = !!session && linkClosed(line, submitted);
  const hint = closed
    ? mayDecide
      ? 'checkin.link.identity.linkClosed'
      : 'checkin.link.identity.linkClosedAsk'
    : session && fromLink(line, submitted)
      ? 'checkin.link.identity.fromLink'
      : null;
  const photos = evidence.isSuccess && evidence.data.length > 0;
  const name = t('compliance.item.VerifyIdentity');

  return (
    <section
      aria-label={name}
      className="space-y-2 rounded-xl border border-border/70 bg-card px-3 py-2.5"
      data-testid="booking-identity-status"
      data-light={line.state}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="min-w-0 break-words text-sm font-medium">{name}</span>
        <ComplianceLight state={line.state} reason={reason} />
      </div>
      {reason ? <p className="text-sm text-foreground/75">{reason}</p> : null}
      {hint ? (
        <p className="text-sm text-muted-foreground" data-testid="booking-identity-hint">
          {t(hint)}
        </p>
      ) : null}
      {closed && mayDecide ? (
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 md:min-h-0"
          onClick={() => requestPhoto.mutate(bookingId)}
          disabled={requestPhoto.isPending}
          loading={requestPhoto.isPending}
          data-testid="booking-identity-request-photo"
        >
          {t('verification.action.request_photo')}
        </Button>
      ) : null}
      {awaitsDecision && photos ? <IdentityReviewAction bookingId={bookingId} guestName={guestName} /> : null}
      {awaitsDecision && !photos && !evidence.isLoading ? (
        <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-0">
          <Link to={VERIFICATIONS_PATH} data-testid="booking-identity-open-verifications">
            {t('checkin.link.identity.openVerifications')}
          </Link>
        </Button>
      ) : null}
    </section>
  );
}
