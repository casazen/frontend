import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ComplianceLight } from '@/features/compliance/components/compliance-light';
import { reasonText } from '@/features/compliance/lib/compliance-light';
import { stayLinesOf } from '@/features/compliance/lib/compliance-lines';
import { lightsOf, useComplianceLights } from '@/features/compliance/use-compliance';
import { IdentityReviewAction } from '@/features/verification/components/identity-review-dialog';
import { reviewPhotosOn } from '@/features/verification/lib/review-photos';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { useIdentityEvidence, useRequestNewPhoto } from '@/queries/verification';
import { verificationPath } from '@/lib/arrival-routes';

const OPERATOR_DECISION = 'operator_decision_required';

export function BookingIdentityStatus({ bookingId, guestName }: { bookingId: string; guestName?: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const lights = useComplianceLights(hasPermission('short-rent', 'booking.read'));
  const summary = lightsOf(lights);
  const line = useMemo(() => stayLinesOf(summary, bookingId).find((candidate) => candidate.action === 'VerifyIdentity'), [summary, bookingId]);
  const { data: session } = useBookingCheckInSession(bookingId);
  const state = session?.identityAction ? 'red' : line?.state;
  const reasonCode = session?.identityAction === 'operator' ? OPERATOR_DECISION
    : session?.identityAction === 'guest' ? 'identity_missing' : line?.reason;
  const mayDecide = hasPermission('short-rent', 'verification.decision');
  const awaitsDecision = reasonCode === OPERATOR_DECISION && mayDecide;
  const evidence = useIdentityEvidence(bookingId, awaitsDecision && reviewPhotosOn(flags));
  const requestPhoto = useRequestNewPhoto();
  const workbench = isFeatureEnabled(flags, 'identityOperatorWorkbench');

  if (!state) return null;

  const submitted = session?.status === 'Completo' || session?.status === 'AlloggiatiInviato';
  const reason = reasonText(reasonCode, state, { t, exists: (key) => i18n.exists(key) });
  const closed = !!session && submitted && state === 'red' && reasonCode !== OPERATOR_DECISION;
  const hint = closed
    ? mayDecide
      ? 'checkin.link.identity.linkClosed'
      : 'checkin.link.identity.linkClosedAsk'
    : session && !submitted && state !== 'green' && reasonCode !== OPERATOR_DECISION
      ? 'checkin.link.identity.fromLink'
      : null;
  const photos = evidence.isSuccess && evidence.data.length > 0;
  const name = t('compliance.item.VerifyIdentity');
  // The guest may never manage the online check-in: whoever decides can always verify the identity by hand, whatever stage the guest is at.
  const byHand = workbench && mayDecide && state !== 'green' && !awaitsDecision;

  return (
    <section
      aria-label={name}
      className="space-y-2 rounded-xl border border-border/70 bg-card px-3 py-2.5"
      data-testid="booking-identity-status"
      data-light={state}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="min-w-0 break-words text-sm font-medium">{name}</span>
        <ComplianceLight state={state} reason={reason} />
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
          {t(session?.identityAction === 'guest' ? 'checkInFollowUp.remindIdentity' : 'verification.action.request_photo')}
        </Button>
      ) : null}
      {byHand ? (
        <div className="space-y-2" data-testid="booking-identity-by-hand">
          <p className="text-sm text-muted-foreground">{t('checkin.link.identity.verifyByHandHint')}</p>
          <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-0">
            <Link to={verificationPath(bookingId)} data-testid="booking-identity-verify-by-hand">
              {t('checkin.link.identity.verifyByHand')}
            </Link>
          </Button>
        </div>
      ) : null}
      {awaitsDecision && photos ? <IdentityReviewAction bookingId={bookingId} guestName={guestName} /> : null}
      {awaitsDecision && !photos && !evidence.isLoading ? (
        <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-0">
          <Link to={verificationPath(bookingId)} data-testid="booking-identity-open-verifications">
            {t('checkin.link.identity.openVerifications')}
          </Link>
        </Button>
      ) : null}
    </section>
  );
}
