import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { activationStepDetail } from '@/lib/activation-labels';
import type { ActivationStep } from '@/types/onboarding.types';

const t = i18n.getFixedT('it');
const exists = (key: string) => i18n.exists(key, { lng: 'it' });

function step(overrides: Partial<ActivationStep>): ActivationStep {
  return { key: 'cin', state: 'done', reason: null, done: 2, total: 2, ...overrides } as ActivationStep;
}

describe('activationStepDetail', () => {
  it('a done CIN step of an org with only Swiss properties says the CIN is not required', () => {
    expect(activationStepDetail(step({ reason: 'cin_not_required', done: 0, total: 0 }), t, exists)).toBe(
      t('activation.reasons.cin_not_required'),
    );
  });

  it('a done CIN step without a reason keeps its count', () => {
    expect(activationStepDetail(step({}), t, exists)).toBe(t('activation.steps.cin.done', { done: 2, total: 2 }));
  });
});
