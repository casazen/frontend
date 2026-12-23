import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { SettingsCard } from '@/components/shared/settings-card';
import { SettingsTable } from '@/features/settings-center/components/settings-table';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useProperties } from '@/queries/use-properties';
import {
  IDENTITY_SEGMENT_MODES,
  IDENTITY_SEGMENT_REASON_MAX_LENGTH,
  type IdentitySegment,
  type IdentitySegmentMode,
  type IdentitySegments,
} from '@/types/biometric-settings.types';
import { SEGMENT_CHANNEL_KEYS, segmentFormatLabel, segmentModeKey, segmentModeOf, segmentReasonKey, suspensionReasonOf } from '../lib/biometric-settings-model';
import { useBiometricCardBusy, useCreateIdentitySegment, useIdentitySegments, useSetIdentitySegmentMode } from '../use-biometric-settings';

function channelLabel(channel: string, t: TFunction): string {
  const key = SEGMENT_CHANNEL_KEYS[channel];
  return key ? t(key) : channel;
}

function segmentName(segment: IdentitySegment, formats: IdentitySegments['formats'], t: TFunction): string {
  return [segment.propertyName ?? t('biometricSettings.segments.allProperties'), segmentFormatLabel(formats, segment.formatId), channelLabel(segment.channel, t)].join(' · ');
}

const qualificationNoteId = (segment: IdentitySegment) => `identity-segment-note-${segment.id}`;

interface SegmentRowProps {
  segment: IdentitySegment;
  formats: IdentitySegments['formats'];
  busy: boolean;
  failure: unknown;
  picked: IdentitySegmentMode | null;
  onPick: (segment: IdentitySegment, mode: IdentitySegmentMode) => void;
  onApply: (segment: IdentitySegment) => void;
}

function SegmentMode({ segment, formats, busy, picked, onPick, onApply }: Omit<SegmentRowProps, 'failure'>) {
  const { t } = useTranslation();
  const current = segmentModeOf(segment.mode);
  return (
    <div className="flex flex-wrap items-center gap-2" data-segment-id={segment.id} data-mode={current}>
      <Select
        aria-label={t('biometricSettings.segments.mode.legend', { name: segmentName(segment, formats, t) })}
        aria-describedby={segment.qualified ? undefined : qualificationNoteId(segment)}
        className="w-auto min-w-40"
        value={picked ?? current}
        disabled={busy}
        onChange={(event) => onPick(segment, event.target.value as IdentitySegmentMode)}
        data-testid="identity-segment-mode"
      >
        {IDENTITY_SEGMENT_MODES.map((mode) => (
          <option key={mode} value={mode} disabled={mode === 'automatic' && !segment.qualified}>{t(segmentModeKey(mode))}</option>
        ))}
      </Select>
      <Button type="button" variant="outline" disabled={busy || picked === null || picked === current} onClick={() => onApply(segment)} data-testid="identity-segment-apply">
        {t('biometricSettings.segments.apply')}
      </Button>
    </div>
  );
}

function SegmentState({ segment, failure }: Pick<SegmentRowProps, 'segment' | 'failure'>) {
  const { t } = useTranslation();
  const mode = segmentModeOf(segment.mode);
  return (
    <div className="min-w-0 space-y-1 text-sm text-muted-foreground">
      <div data-testid="identity-segment-qualification" data-qualified={segment.qualified ? 'true' : 'false'}>
        {segment.qualified ? (
          <Badge variant="success">
            {segment.qualifiedPolicyVersion ? t('biometricSettings.segments.qualifiedFor', { version: segment.qualifiedPolicyVersion }) : t('biometricSettings.segments.qualified')}
          </Badge>
        ) : (
          t(segmentReasonKey(segment.qualificationReason ?? 'segment_not_qualified'))
        )}
      </div>
      {!segment.qualified && <p id={qualificationNoteId(segment)} className="text-xs">{t('biometricSettings.segments.automaticNeedsQualification')}</p>}
      {mode === 'automatic' && !segment.autoApprovalAllowed && (
        <p data-testid="identity-segment-not-approving">
          {t('biometricSettings.segments.notApproving')} {segment.autoApprovalReason ? t(segmentReasonKey(segment.autoApprovalReason)) : null}
        </p>
      )}
      {mode === 'suspended' && segment.suspendedReason && (
        <p className="break-words" data-testid="identity-segment-suspended-reason">
          {t('biometricSettings.segments.suspendedReason', { reason: segment.suspendedReason })}
        </p>
      )}
      {failure !== null && (
        <Alert variant="danger" data-testid="identity-segment-error">
          {getProblemMessage(failure, t) ?? t('biometricSettings.segments.saveFailed')}
        </Alert>
      )}
    </div>
  );
}

interface SuspendDialogProps {
  segment: IdentitySegment;
  name: string;
  onClose: () => void;
}

function SuspendDialog({ segment, name, onClose }: SuspendDialogProps) {
  const { t } = useTranslation();
  const setMode = useSetIdentitySegmentMode();
  const [reason, setReason] = useState('');
  const clean = suspensionReasonOf(reason);

  return (
    <ConfirmationDialog
      open
      onOpenChange={(open) => {
        if (!open && !setMode.isPending) onClose();
      }}
      title={t('biometricSettings.segments.suspend.title')}
      description={t('biometricSettings.segments.suspend.description', { name })}
      confirmLabel={t('biometricSettings.segments.suspend.confirm')}
      confirmDisabled={clean === null}
      isLoading={setMode.isPending}
      contentClassName="sm:max-h-[90dvh] sm:overflow-y-auto"
      onCloseAutoFocus={(event) => event.preventDefault()}
      onConfirm={async () => {
        if (clean === null) return;
        await setMode.mutateAsync({ id: segment.id, request: { mode: 'suspended', reason: clean } });
      }}
    >
      <Field
        label={t('biometricSettings.segments.suspend.reasonLabel')}
        hint={t('biometricSettings.segments.suspend.reasonHint')}
        counter={`${reason.length}/${IDENTITY_SEGMENT_REASON_MAX_LENGTH}`}
      >
        <Textarea
          data-testid="identity-segment-suspend-reason"
          rows={3}
          maxLength={IDENTITY_SEGMENT_REASON_MAX_LENGTH}
          required
          value={reason}
          disabled={setMode.isPending}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      {setMode.isError && (
        <Alert variant="danger" data-testid="identity-segment-suspend-error">
          {getProblemMessage(setMode.error, t) ?? t('biometricSettings.segments.saveFailed')}
        </Alert>
      )}
    </ConfirmationDialog>
  );
}

interface AutomaticDialogProps {
  segment: IdentitySegment;
  name: string;
  onClose: () => void;
}

/**
 * The confirmation of «Automatica»: the mode in which the system approves a guest without a person is never one choice away. The host reads what it means and confirms before anything is sent; what the server
 * refuses (422: the qualification was withdrawn since the list was read) is told inside the dialog, which stays open, and the dialog cannot be left while the request is on its way, as the one of the suspension.
 */
function AutomaticDialog({ segment, name, onClose }: AutomaticDialogProps) {
  const { t } = useTranslation();
  const setMode = useSetIdentitySegmentMode();

  return (
    <ConfirmationDialog
      open
      onOpenChange={(open) => {
        if (!open && !setMode.isPending) onClose();
      }}
      title={t('biometricSettings.segments.automatic.title')}
      description={t('biometricSettings.segments.automatic.description', { name })}
      consequences={[t('biometricSettings.segments.automatic.consequences.approves'), t('biometricSettings.segments.automatic.consequences.revocable')]}
      confirmLabel={t('biometricSettings.segments.automatic.confirm')}
      isLoading={setMode.isPending}
      onCloseAutoFocus={(event) => event.preventDefault()}
      onConfirm={async () => {
        await setMode.mutateAsync({ id: segment.id, request: { mode: 'automatic' } });
      }}
    >
      {setMode.isError && (
        <Alert variant="danger" data-testid="identity-segment-automatic-error">
          {getProblemMessage(setMode.error, t) ?? t('biometricSettings.segments.saveFailed')}
        </Alert>
      )}
    </ConfirmationDialog>
  );
}

interface AddSegmentProps {
  overview: IdentitySegments;
  busy: boolean;
}

function AddSegment({ overview, busy }: AddSegmentProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const create = useCreateIdentitySegment();
  const [open, setOpen] = useState(false);
  const [propertyId, setPropertyId] = useState('');
  const [formatId, setFormatId] = useState<string | null>(null);
  const [channel, setChannel] = useState<string | null>(null);
  const properties = useProperties({ mode: 'short' }, { fresh: true, enabled: open && hasPermission('short-rent', 'property.read') });
  const chosenFormat = formatId ?? overview.formats[0]?.id ?? '';
  const chosenChannel = channel ?? overview.channels[0] ?? '';
  const complete = chosenFormat !== '' && chosenChannel !== '';

  const close = () => {
    setOpen(false);
    setPropertyId('');
    setFormatId(null);
    setChannel(null);
    create.reset();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (busy || !complete) return;
    create.mutate({ ...(propertyId !== '' ? { propertyId } : {}), formatId: chosenFormat, channel: chosenChannel }, { onSuccess: close });
  };

  if (!open) {
    return (
      <div>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(true)} data-testid="identity-segment-add">
          {t('biometricSettings.segments.add.open')}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border p-4" data-testid="identity-segment-form">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">{t('biometricSettings.segments.add.title')}</h3>
        <p className="text-sm text-foreground/70">{t('biometricSettings.segments.add.hint')}</p>
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-3">
        <Field label={t('biometricSettings.segments.add.property')}>
          <Select data-testid="identity-segment-property-select" value={propertyId} disabled={busy} onChange={(event) => setPropertyId(event.target.value)}>
            <option value="">{t('biometricSettings.segments.allProperties')}</option>
            {(properties.isError ? [] : (properties.data ?? [])).map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('biometricSettings.segments.add.format')}>
          <Select data-testid="identity-segment-format-select" value={chosenFormat} disabled={busy || overview.formats.length === 0} onChange={(event) => setFormatId(event.target.value)}>
            {overview.formats.map((format) => (
              <option key={format.id} value={format.id}>
                {format.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('biometricSettings.segments.add.channel')}>
          <Select data-testid="identity-segment-channel-select" value={chosenChannel} disabled={busy || overview.channels.length === 0} onChange={(event) => setChannel(event.target.value)}>
            {overview.channels.map((code) => (
              <option key={code} value={code}>
                {channelLabel(code, t)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {properties.isError && <p className="text-sm text-foreground/70">{t('biometricSettings.segments.add.propertiesError')}</p>}
      {overview.formats.length === 0 && <p className="text-sm text-foreground/70">{t('biometricSettings.segments.add.noFormats')}</p>}

      {create.isError && (
        <Alert variant="danger" data-testid="identity-segment-create-error">
          {getProblemMessage(create.error, t) ?? t('biometricSettings.segments.saveFailed')}
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={create.isPending} disabled={busy || !complete} data-testid="identity-segment-submit">
          {t('biometricSettings.segments.add.submit')}
        </Button>
        <Button type="button" variant="ghost" disabled={create.isPending} onClick={close}>
          {t('biometricSettings.segments.add.cancel')}
        </Button>
      </div>
    </form>
  );
}

/**
 * The segments of the self-hosted identity verification, inside the card «Verifica dell'identità» (E70/F03/US01/T02, NF-194, decision D4): for each property (or all of them) × document type × browser, whether the
 * policy only observes (the system works out a decision and a person always decides), may approve by itself (a segment that is qualified, with the platform permission on) or is suspended, and why a segment cannot
 * be automatic. The host adds a segment and changes its mode; the qualification is the platform administrators' (no screen here, and the hint says so). A mode is chosen in the group and sent with «Applica» (a suspension
 * asks for its reason, «Automatica» for a confirmation): moving through the group with the keys never writes anything.
 *
 * Only for the org billing administrator and only while both flags are on: anything else draws nothing and asks nothing (the server asks the same of every call). A write the server refuses (422) is told in its own
 * words next to the segment, or inside the dialog of the suspension or of «Automatica»; and while any write of the card is in flight every control stays off.
 */
export function IdentitySegmentsSection() {
  const { t } = useTranslation();
  const { flags, aiAccess } = useFeatureFlags();
  const { contexts } = useWorkspace();
  const available = aiAccess === true && isFeatureEnabled(flags, 'checkInIdentityVerification') && isFeatureEnabled(flags, 'checkInIdentitySelfHosted') && isOrgBillingAdmin(contexts);
  const segments = useIdentitySegments(available);
  const setMode = useSetIdentitySegmentMode();
  const busy = useBiometricCardBusy();
  const [picks, setPicks] = useState<Readonly<Record<string, IdentitySegmentMode>>>({});
  const [confirming, setConfirming] = useState<{ segment: IdentitySegment; mode: 'automatic' | 'suspended'; name: string } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<string | null>(null);

  useEffect(() => {
    const id = focusAfter.current;
    if (id === null || busy) return;
    focusAfter.current = null;
    list.current?.querySelector<HTMLSelectElement>(`[data-segment-id="${CSS.escape(id)}"] select`)?.focus();
  });

  if (!available) return null;

  const overview = segments.isError ? undefined : segments.data;

  const dropPick = (id: string) => setPicks((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));

  const pick = (segment: IdentitySegment, mode: IdentitySegmentMode) => {
    if (busy) return;
    setMode.reset();
    if (mode === segmentModeOf(segment.mode)) dropPick(segment.id);
    else setPicks((current) => ({ ...current, [segment.id]: mode }));
  };

  const apply = (segment: IdentitySegment) => {
    const mode = picks[segment.id];
    if (busy || mode === undefined || mode === segmentModeOf(segment.mode)) return;
    setMode.reset();
    if (mode === 'observation') {
      setMode.mutate(
        { id: segment.id, request: { mode } },
        {
          onSettled: () => {
            dropPick(segment.id);
            focusAfter.current = segment.id;
          },
        },
      );
      return;
    }
    setConfirming({ segment, mode, name: segmentName(segment, overview?.formats ?? [], t) });
  };

  const closeConfirmation = () => {
    setMode.reset();
    if (confirming !== null) {
      dropPick(confirming.segment.id);
      focusAfter.current = confirming.segment.id;
    }
    setConfirming(null);
  };

  return (
    <div ref={list}>
    <SettingsCard title={t('biometricSettings.segments.title')} description={t('biometricSettings.segments.description')} testId="identity-segments-section">

      {segments.isError ? (
        <Alert
          variant="danger"
          data-testid="identity-segments-error"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void segments.refetch()}>
              {t('biometricSettings.segments.retry')}
            </Button>
          }
        >
          {t('biometricSettings.segments.loadError')}
        </Alert>
      ) : overview === undefined ? (
        <div data-testid="identity-segments-loading">
          <SkeletonLine lines={3} lineClassName="h-10" />
        </div>
      ) : (
        <>
          <Alert variant="info" data-testid="identity-segments-observation">
            <p>{t('biometricSettings.segments.observation')}</p>
            {!overview.autoApprovalEnabled && (
              <p className="mt-1" data-testid="identity-segments-auto-disabled">
                {t('biometricSettings.segments.autoDisabled')}
              </p>
            )}
          </Alert>

          <p className="flex flex-wrap items-center gap-2 text-sm" data-testid="identity-segments-policy">
            {overview.activePolicy.version !== null ? t('biometricSettings.segments.policy.version', { version: overview.activePolicy.version }) : t('biometricSettings.segments.policy.none')}
            {overview.activePolicy.version !== null && overview.activePolicy.provisional && <Badge variant="warning">{t('biometricSettings.segments.policy.provisional')}</Badge>}
          </p>

          {overview.segments.length === 0 ? (
            <p className="text-sm text-foreground/70" data-testid="identity-segments-empty">
              {t('biometricSettings.segments.empty')}
            </p>
          ) : (
            <SettingsTable
              label={t('biometricSettings.segments.title')}
              rows={overview.segments}
              rowKey={(segment) => segment.id}
              rowTestId={() => 'identity-segment'}
              columns={[
                { id: 'segment', label: t('biometricSettings.segments.columns.segment'), render: (segment) => segmentName(segment, overview.formats, t) },
                {
                  id: 'mode',
                  label: t('biometricSettings.segments.modeLabel'),
                  render: (segment) => <SegmentMode segment={segment} formats={overview.formats} busy={busy} picked={picks[segment.id] ?? null} onPick={pick} onApply={apply} />,
                },
                {
                  id: 'state',
                  label: t('biometricSettings.segments.columns.state'),
                  render: (segment) => <SegmentState segment={segment} failure={setMode.isError && setMode.variables?.id === segment.id ? setMode.error : null} />,
                },
              ]}
            />
          )}

          <AddSegment overview={overview} busy={busy} />

          <p className="text-sm text-foreground/70" data-testid="identity-segments-qualification-hint">
            {t('biometricSettings.segments.qualificationHint')}
          </p>
        </>
      )}

      {confirming?.mode === 'suspended' && <SuspendDialog key={confirming.segment.id} segment={confirming.segment} name={confirming.name} onClose={closeConfirmation} />}
      {confirming?.mode === 'automatic' && <AutomaticDialog key={confirming.segment.id} segment={confirming.segment} name={confirming.name} onClose={closeConfirmation} />}
    </SettingsCard>
    </div>
  );
}
