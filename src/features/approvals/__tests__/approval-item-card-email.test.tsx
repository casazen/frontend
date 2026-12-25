import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { ApprovalItemCard } from '@/features/approvals/components/approval-item-card';
import { emailDocument, isHtmlBody, messageDocument } from '@/features/marketing/studio/email-document';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';

const campaign = (contentText: string): ApprovalQueueItem => ({
  id: 'campaign-1',
  itemType: 'Campaign',
  itemId: 'c-1',
  contentText,
  contentVersion: null,
  isAiGenerated: true,
  status: 'Pending',
  approvedByUserId: null,
  approvedAt: null,
  createdAt: '2026-12-01T08:00:00Z',
  expiresAt: '2026-12-08T08:00:00Z',
  propertyId: 'p1',
  originAction: 'ApproveCampaign',
  originActionStatus: 'Pending',
  originActionError: null,
  originActionExecutedAt: null,
  originActionResult: null,
  confidenceScore: null,
  situationCode: null,
  threadKey: null,
  editedContentText: null,
  editedAt: null,
  rejectionReason: null,
});

function view(item: ApprovalQueueItem) {
  return render(
    <MemoryRouter>
      <ApprovalItemCard item={item} busy={false} approving={false} onApprove={vi.fn()} onEdit={vi.fn()} onReject={vi.fn()} />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

describe('a yes that did not work', () => {
  const failed = (originActionError: string): ApprovalQueueItem => ({ ...campaign('Offerta\n\nTesto di prova.'), itemType: 'AgentAction', originActionStatus: 'Failed', originActionError });

  it('is approved again when the terms changed, and tried again otherwise', () => {
    const { unmount } = view(failed('outside.changed'));
    expect(screen.getByTestId('approval-item-failure')).toHaveTextContent('Le condizioni sono cambiate: controlla e approva di nuovo.');
    expect(screen.getByTestId('approval-item-failure')).not.toHaveTextContent('Puoi riprovare');
    expect(screen.getByRole('button', { name: 'Approva' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull();
    unmount();
    view(failed('tool.busy'));
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeVisible();
  });
});

describe('campaign e-mail in the approval queue', () => {
  it('shows an HTML campaign as the guest sees it, in a frame without scripts, instead of raw tags', () => {
    view(campaign('Vendemmia a Villa Sofia\n\n<h1>La vendemmia ti aspetta</h1><p>Tre notti tra i filari.</p>'));
    const frame = screen.getByTestId('approval-item-email');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain('<h1>La vendemmia ti aspetta</h1>');
    expect(screen.queryByText(/<h1>/)).not.toBeInTheDocument();
  });

  it('keeps a plain-text campaign as text', () => {
    view(campaign('Offerta di dicembre\n\nSconto del 10% per chi prenota presto.'));
    expect(screen.getByText('Sconto del 10% per chi prenota presto.')).toBeVisible();
    expect(screen.queryByTestId('approval-item-email')).not.toBeInTheDocument();
  });

  it('keeps an address or a placeholder in angle brackets as text', () => {
    const body = 'Scrivi a <info@hotel.it>, ciao <nome>.';
    view(campaign(`Offerta\n\n${body}`));
    expect(screen.getByText(body)).toBeVisible();
    expect(screen.queryByTestId('approval-item-email')).not.toBeInTheDocument();
    expect(isHtmlBody(body)).toBe(false);
    expect(messageDocument(body)).toContain('Scrivi a &lt;info@hotel.it&gt;, ciao &lt;nome&gt;.');
  });

  it('wraps the preview in a policy that blocks scripts and calls outside https images', () => {
    const document = emailDocument('<p>Ciao</p>');
    expect(document).toContain("default-src 'none'");
    expect(document).toContain('img-src https: data:');
    expect(document).not.toContain('script-src');
  });
});
