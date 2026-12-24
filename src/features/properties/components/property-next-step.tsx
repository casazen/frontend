import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalmActionButton, type CalmAction } from '@/components/shared/calm/calm-action';
import { Skeleton } from '@/components/ui/skeleton';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { knownBlockers, stepTitle } from '@/features/compliance/activation-wizard-model';
import { deadlineNote } from '@/features/compliance/lib/cockpit-model';
import { periodName, reasonText } from '@/features/compliance/lib/compliance-light';
import { pendingLines, propertyLinesOf, type ComplianceLine } from '@/features/compliance/lib/compliance-lines';
import { COMPLIANCE_COCKPIT_PATH } from '@/features/compliance/ticino/ticino-layer-address';
import { lightsCouldNotBeRead, lightsOf, useComplianceActivation, useComplianceLights } from '@/features/compliance/use-compliance';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { COMPLIANCE_ACTION_TARGETS, complianceActionRoute, isCurrentAddress } from '@/lib/compliance-routes';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatStayDate, romeDateOf } from '@/lib/stay-dates';
import type { PropertyStatus } from '@/lib/status-dictionary';
import type { PropertyDetailDto } from '@/types';
import { isActivationStep, nextStepOf } from '../lib/property-sheet';
import { PROPERTIES_PATH, propertyWizardPath, propertyCalendarPath, propertyTabPath } from '../properties-paths';
import { OverviewCard, OverviewRow, QUIET_ACTION } from '@/components/shared/overview-card';

interface PropertyNextStepProps {
  property: PropertyDetailDto;
  status: PropertyStatus;
  canWrite: boolean;
  canReadBookings: boolean;
  onReactivate: () => void;
  onEditCin: () => void;
  reactivating: boolean;
}

interface StepView {
  title: string;
  detail: string;
  /** The same in fewer words, for a phone. */
  shortDetail?: string;
  hostTurn?: boolean;
  action: CalmAction;
}

const WIDE = 'h-9 min-h-9 pointer-coarse:min-h-11 max-md:w-full';
const QUIET_WIDE = `${WIDE} ${QUIET_ACTION}`;

const inOneLine = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

/** «Tocca a te» opens the detail on a computer and follows the title on a phone. */
function useRowText() {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  return (title: string, hostTurn: boolean | undefined, detail: string) => {
    const turn = hostTurn && t('property.next.whoHost');
    return phone && turn
      ? { title: <>{title}<span className="font-normal">{` · ${turn}`}</span></>, detail }
      : { title, detail: inOneLine(turn, detail) };
  };
}

export function PropertyNextStep({ property, status, canWrite, canReadBookings, onReactivate, onEditCin, reactivating }: PropertyNextStepProps) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const rowText = useRowText();
  const language = i18n.language;
  // A bare 403 on this read takes the person to «nessun accesso»: it is asked only by whoever may read the bookings, as the API requires.
  const compliance = useCommercialModule('compliance');
  const wantsLights = compliance && canReadBookings && (status === 'Active' || status === 'Paused');
  const lights = useComplianceLights(wantsLights);
  const summary = wantsLights ? lightsOf(lights) : undefined;
  const lightsFailed = wantsLights && lightsCouldNotBeRead(lights);
  const pending = useMemo(() => (summary ? pendingLines(propertyLinesOf(summary, property.id)) : []), [summary, property.id]);
  const kind = nextStepOf({
    status,
    cinStatus: property.cinStatus,
    country: property.country,
    photoCount: displayableMediaUrls(property.photoUrls).length,
    canWrite,
  });

  const activation = useComplianceActivation(isActivationStep(kind) ? property.id : '');
  const steps = activation.data?.steps;
  const missing = steps
    ? [...new Set(knownBlockers(steps).map((blocker) => blocker.step))].map((id) => stepTitle(id, steps, t, (key) => i18n.exists(key)))
    : [];
  const activationDetail = (explainKey: string) => (missing.length > 0 ? t('property.next.pending.missing', { steps: missing.join(', ') }) : t(explainKey));

  const toProperties: CalmAction = { label: t('property.next.toProperties'), href: PROPERTIES_PATH };

  const viewOfStep = (): StepView => {
    switch (kind) {
      case 'suspended':
        return {
          title: t('property.next.suspended.title'),
          detail: activationDetail('status.property.Suspended.explain'),
          hostTurn: canWrite,
          action: canWrite ? { label: t('property.next.suspended.action'), href: propertyWizardPath(property.id), testId: 'property-next-activate' } : toProperties,
        };
      case 'completeActivation':
        return {
          title: t('property.next.pending.title'),
          detail: activationDetail('status.property.Pending.explain'),
          hostTurn: canWrite,
          action: canWrite ? { label: t('property.next.pending.action'), href: propertyWizardPath(property.id), testId: 'property-next-activate' } : toProperties,
        };
      case 'reactivate': {
        const since = formatStayDate(romeDateOf(property.pausedAt), language);
        return {
          title: t('property.next.paused.title'),
          detail: inOneLine(since && t('property.list.pausedSince', { date: since }), t('status.property.Paused.explain')),
          hostTurn: canWrite,
          action: canWrite ? { label: t('property.list.actions.reactivate'), onClick: onReactivate, loading: reactivating, testId: 'property-next-reactivate' } : toProperties,
        };
      }
      case 'cinMissing':
      case 'cinInvalid':
        return {
          title: t(`property.next.${kind}.title`),
          detail: t(kind === 'cinMissing' ? 'property.cin.badge.tooltipMissing' : 'property.cin.badge.tooltipInvalid'),
          hostTurn: canWrite,
          action: canWrite ? { label: t(`property.next.${kind}.action`), onClick: onEditCin, testId: 'property-next-cin' } : toProperties,
        };
      case 'addPhotos':
        return {
          title: t('property.next.photos.title'),
          detail: t('property.next.photos.body'),
          shortDetail: t('property.next.photos.bodyShort'),
          hostTurn: true,
          action: { label: t('property.next.photos.title'), href: propertyTabPath(property.id, 'photos'), testId: 'property-next-photos' },
        };
      case 'allInOrder': {
        const arrival = property.bookingsSummary.nextCheckIn ? formatStayDate(stayDateOf(property.bookingsSummary.nextCheckIn), language, { day: '2-digit', month: '2-digit' }) : '';
        return {
          title: t('property.next.allInOrder.title'),
          detail: arrival ? t('property.next.allInOrder.nextArrival', { date: arrival }) : t('status.property.Active.explain'),
          action: canReadBookings
            ? { label: t('property.list.actions.calendar'), href: propertyCalendarPath(property.id), testId: 'property-next-calendar' }
            : toProperties,
        };
      }
    }
  };

  const readingLights = wantsLights && lights.isLoading;
  // «Tutto in ordine» is said only when the compliance items were read and none is open.
  const showStep = kind !== 'allInOrder' || (!readingLights && !lightsFailed && pending.length === 0);
  const view = viewOfStep();

  return (
    <OverviewCard title={t('property.next.heading')} data-testid="property-next-step" data-next-step={showStep ? kind : pending.length > 0 ? 'compliance' : lightsFailed ? 'complianceUnavailable' : 'loading'}>
      {showStep ? (
        <OverviewRow {...rowText(view.title, view.hostTurn, phone ? (view.shortDetail ?? view.detail) : view.detail)}>
          <CalmActionButton action={view.action} size="sm" variant={kind === 'allInOrder' ? 'ghost' : 'ink'} className={kind === 'allInOrder' ? QUIET_WIDE : WIDE} />
        </OverviewRow>
      ) : null}
      {readingLights ? (
        <div role="status" aria-busy="true" data-testid="property-next-step-loading">
          <span className="sr-only">{t('shared.loading.srOnly')}</span>
          <Skeleton aria-hidden="true" className="h-10 w-full motion-reduce:animate-none" />
        </div>
      ) : null}
      {lightsFailed ? (
        <OverviewRow title={t('compliance.lines.unavailable.title')} detail={t('compliance.lines.unavailable.body')} data-testid="property-next-compliance-unavailable">
          <CalmActionButton
            size="sm"
            variant="ghost"
            className={QUIET_WIDE}
            action={{ label: t('shared.errorState.retry'), onClick: () => void lights.refetch(), loading: lights.isFetching, testId: 'property-next-step-retry' }}
          />
        </OverviewRow>
      ) : null}
      {pending.length > 0 ? <ComplianceRow lines={pending} propertyName={property.name} /> : null}
    </OverviewCard>
  );
}

function ComplianceRow({ lines, propertyName }: { lines: ComplianceLine[]; propertyName: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const location = useLocation();
  const rowText = useRowText();
  const [line] = lines;
  const toCockpit: CalmAction = { label: t('property.next.compliance.open'), href: COMPLIANCE_COCKPIT_PATH, testId: 'property-next-compliance' };

  if (lines.length > 1) {
    return (
      <OverviewRow title={t('property.next.compliance.several', { count: lines.length })} detail={t('property.next.compliance.where')} data-testid="property-next-compliance-row">
        <CalmActionButton action={toCockpit} size="sm" variant="ghost" className={QUIET_WIDE} />
      </OverviewRow>
    );
  }

  const route = line.item.automatic ? null : complianceActionRoute(line.item, hasPermission);
  const opens = route !== null && !isCurrentAddress(route, location);
  const hostTurn = line.state === 'red' && opens && hasPermission('short-rent', COMPLIANCE_ACTION_TARGETS[line.action].write);
  const title =
    line.state === 'red'
      ? t(`dashboard.todo.${line.action}.title`, { label: propertyName, period: periodName(line.period, i18n.language) || t('compliance.item.noPeriod') })
      : t('property.next.compliance.waiting.title');
  const reason = reasonText(line.reason, line.state, { t, exists: (key) => i18n.exists(key) });
  const deadline = deadlineNote(line.dueAt, { t, locale: i18n.language })?.text;

  return (
    <OverviewRow {...rowText(title, hostTurn, inOneLine(reason, deadline))} data-testid="property-next-compliance-row">
      <CalmActionButton
        action={route && opens ? { label: t('property.next.compliance.open'), href: route, testId: 'property-next-compliance' } : toCockpit}
        size="sm"
        variant="ghost"
        className={QUIET_WIDE}
      />
    </OverviewRow>
  );
}
