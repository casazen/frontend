import type { PresenceMove, PresencePose } from '@/types/public-checkin.types';

export interface GuidedProgress {
  neutralYaw: number[];
  baseline: number | null;
  moveIndex: number;
  consecutive: number;
}

export function observeGuidedPose(
  progress: GuidedProgress,
  pose: PresencePose | null,
  stamp: number | null,
  plan: { steps: PresenceMove[]; leadInMs: number },
  neutralLimit: number,
  turnThreshold: number,
): 'start' | 'wait' | 'advance' | 'restart' {
  if (progress.moveIndex < 0 && stamp !== null && stamp >= plan.leadInMs && progress.neutralYaw.length < 3) return 'restart';
  if (!pose || !('yaw' in pose) || !Number.isFinite(pose.yaw) || !Number.isFinite(pose.pitch)) {
    progress.consecutive = 0;
    return 'wait';
  }

  if (progress.moveIndex < 0) {
    if (Math.abs(pose.yaw) > neutralLimit || Math.abs(pose.pitch) > neutralLimit) return 'wait';
    if (stamp === null) return 'start';
    if (stamp < plan.leadInMs) {
      if (progress.neutralYaw.length < 3) progress.neutralYaw.push(pose.yaw);
      return 'wait';
    }
    const sorted = progress.neutralYaw.sort((a, b) => a - b);
    progress.baseline = sorted[1];
  } else {
    if (progress.baseline === null) return 'wait';
    const delta = pose.yaw - progress.baseline;
    const departure = plan.steps[progress.moveIndex] === 'turn_right' ? delta : -delta;
    progress.consecutive = departure >= turnThreshold ? progress.consecutive + 1 : 0;
    if (progress.consecutive < 2) return 'wait';
  }

  progress.consecutive = 0;
  progress.moveIndex += 1;
  return 'advance';
}
