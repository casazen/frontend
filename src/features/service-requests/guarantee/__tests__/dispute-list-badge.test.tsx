import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import type { ServiceDisputeSummary } from '@/types/service-dispute';
import { DisputeListBadge } from '../dispute-list-badge';

const awaitingSupplier: ServiceDisputeSummary = { status: 'AwaitingSupplier', replyDueAt: '2026-12-04T17:00:00Z', redoAnswer: 'none', aiAppliesAt: null };

function renderBadge(dispute: ServiceDisputeSummary | null, perspective: 'payer' | 'supplier') {
  return render(
    <I18nextProvider i18n={i18n}>
      <DisputeListBadge dispute={dispute} perspective={perspective} />
    </I18nextProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => cleanup());

describe('The dispute in the lists of requests', () => {
  it('Payer_OpenDispute_SaysAProblemIsReported', () => {
    renderBadge(awaitingSupplier, 'payer');

    expect(screen.getByTestId('dispute-list-badge')).toHaveTextContent(i18n.t('serviceDispute.badge.payerOpen'));
  });

  it('Payer_ClosedDispute_SaysItIsClosed', () => {
    renderBadge({ ...awaitingSupplier, status: 'ResolvedForCustomer' }, 'payer');

    expect(screen.getByTestId('dispute-list-badge')).toHaveTextContent(i18n.t('serviceDispute.badge.payerClosed'));
  });

  it('Supplier_AwaitingItsReply_SaysByWhenInRomeTime', () => {
    renderBadge(awaitingSupplier, 'supplier');

    const badge = screen.getByTestId('dispute-list-badge');
    expect(badge).toHaveTextContent(/Rispondi entro 4 dic/);
    expect(badge).toHaveTextContent('18:00');
  });

  it('Supplier_AwaitingTheDecision_SaysCasaZenIsReviewing', () => {
    renderBadge({ ...awaitingSupplier, status: 'AwaitingDecision' }, 'supplier');

    expect(screen.getByTestId('dispute-list-badge')).toHaveTextContent(i18n.t('serviceDispute.badge.supplierReview'));
  });

  it('Supplier_ClosedDispute_AndNoDispute_ShowNothing', () => {
    const { rerender } = renderBadge({ ...awaitingSupplier, status: 'Withdrawn' }, 'supplier');
    expect(screen.queryByTestId('dispute-list-badge')).not.toBeInTheDocument();

    rerender(
      <I18nextProvider i18n={i18n}>
        <DisputeListBadge dispute={null} perspective="payer" />
      </I18nextProvider>,
    );
    expect(screen.queryByTestId('dispute-list-badge')).not.toBeInTheDocument();
  });
});
