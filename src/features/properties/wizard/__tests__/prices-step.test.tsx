import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import i18n from '@/i18n/config';
import { WorkspaceFeatureFlags } from '@/contexts/workspace-feature-flags';
import { buildDemoProfile } from '@/lib/demo-profile';
import { NEW_PROPERTY_DEFAULTS, type PropertyWizardValues } from '../property-wizard-model';
import { PricesStep } from '../steps/prices-step';

vi.mock('@/queries/use-properties', () => ({ useProperty: () => ({ data: undefined }), useCancellationPolicies: () => ({ data: [] }) }));
vi.mock('@/features/compliance/use-compliance', () => ({ useComplianceActivation: () => ({ data: undefined }) }));
vi.mock('../steps/ai-price-card', () => ({ AiPriceCard: () => <div data-testid="ai-price" /> }));
vi.mock('../steps/stay-discounts-editor', () => ({ StayDiscountsEditor: () => <div data-testid="stay-discounts" /> }));

function Step() {
  const form = useForm<PropertyWizardValues>({ defaultValues: NEW_PROPERTY_DEFAULTS });
  return <PricesStep form={form} propertyId="house" />;
}

function renderWith(commercialEnabledAddons: string[]) {
  const client = new QueryClient();
  client.setQueryData(['me'], { ...buildDemoProfile('short-stay'), commercialEnabledAddons });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <WorkspaceFeatureFlags area="short-rent"><Step /></WorkspaceFeatureFlags>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('PricesStep', () => {
  it.each([
    ['the Base plan', ['channels', 'pricing'], true, false],
    ['the Base plan with the AI', ['channels', 'pricing', 'ai'], true, true],
    ['an earlier offer without the prices', ['channels', 'ai'], false, false],
  ])('with %s shows the stay discounts and the AI price only when they are included', (_plan, addons, discounts, ai) => {
    renderWith(addons);
    expect(screen.queryAllByTestId('stay-discounts')).toHaveLength(discounts ? 1 : 0);
    expect(screen.queryAllByTestId('ai-price')).toHaveLength(ai ? 1 : 0);
  });
});
