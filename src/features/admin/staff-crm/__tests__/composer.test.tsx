import { splitDraft, joinDraft } from '../chat-draft';
import { WhatsAppChat } from '../whatsapp';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Composer } from '../composer';
import { exclusion, initial, personalize } from '../model';

const lead = {
  ...initial,
  id: 'one',
  name: 'Lago',
  area: 'Como',
  revision: 3,
  email: 'demo@example.org',
  emailProof: 'Richiesta documentata',
  whatsapp: '+393301234567',
};
const config = {
  prospects: [],
  history: [],
  email: true,
  whatsapp: true,
  templateText: 'Demo {azienda} a {zona}',
  template: 'demo',
  language: 'it',
};

describe('CRM commerciale', () => {
  it('keeps authorizations separate and respects suppression', () => {
    expect(exclusion(lead, 'whatsapp')).toBeTruthy();
    expect(exclusion(lead, 'call')).toBeTruthy();
    expect(exclusion({ ...lead, blocked: true }, 'email')).toBeTruthy();
    expect(personalize(config.templateText, lead)).toBe('Demo Lago a Como');
  });

  it('requires confirmation, excludes blocked leads and sends revision identifiers', () => {
    const submit = vi.fn();
    render(
      <Composer
        list={[lead, { ...lead, id: 'two', blocked: true }]}
        config={config}
        close={vi.fn()}
        busy={false}
        submit={submit}
      />,
    );
    const send = screen.getByRole('button', { name: /Metti in coda|Queue ·/ });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^(Oggetto|Subject)$/), { target: { value: 'Demo' } });
    fireEvent.change(screen.getByLabelText(/^(Messaggio|Message)$/), { target: { value: 'Ciao {azienda}' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(send);
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ recipients: { one: 3 }, channel: 'email' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    expect(send).toBeDisabled();
  });
});

it('queues only eligible suppliers without a pending invitation', () => {
  const supplier = { ...lead, supplier: true, segment: 'cleaning', comuneCode: '013075' };
  const submit = vi.fn();
  render(
    <Composer
      list={[
        supplier,
        { ...supplier, id: 'b', blocked: true },
        { ...supplier, id: 'c', country: 'CH' },
        { ...supplier, id: 'd' },
      ]}
      config={{ ...config, invite: true, invitations: [{ prospect: 'd', status: 'pending', expires: '' }] }}
      close={vi.fn()}
      busy={false}
      submit={submit}
    />,
  );
  expect(screen.getByText(/1 destinatario · 3 esclusi|1 recipient · 3 excluded/)).toBeInTheDocument();
  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toMatch(/\{azienda\}.*\{zona\}/);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: /Metti in coda|Queue ·/ }));
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ channel: 'invite', recipients: { one: 3 } }));
});

it('opens a manual draft without granting campaign permission and respects opt-outs', () => {
  const record = { ...lead, priority: '1 • Pilota', whatsappProof: 'Opt-in' };
  const { rerender } = render(<WhatsAppChat record={record} />);
  const link = screen.getByRole('link', { hidden: true });
  expect(new URL(link.getAttribute('href')!).searchParams.get('text')).toContain('Design Partner');
  fireEvent.change(screen.getByRole('textbox', { hidden: true }), { target: { value: 'Ciao & demo?' } });
  expect(link.getAttribute('href')).toBe('https://wa.me/393301234567?text=Ciao%20%26%20demo%3F');
  rerender(<WhatsAppChat record={{ ...record, blocked: true }} />);
  expect(screen.queryByRole('link', { hidden: true })).toBeNull();
  rerender(<WhatsAppChat record={lead} />);
  expect(screen.getByTestId('staff-crm-whatsapp')).toBeInTheDocument();
  expect(exclusion(lead, 'whatsapp')).toBeTruthy();
  rerender(<WhatsAppChat record={{ ...lead, stage: 'Non pertinente' }} />);
  expect(screen.queryByRole('link')).toBeNull();
});

it.each([false, true])('uses the exact saved WhatsApp draft without staff notes, supplier=%s', (supplier) => {
  const draft = 'Buongiorno 👋\n\nCase & Design Partner? Più informazioni #1';
  const notes = joinDraft('Riservato', draft) + '\nNota interna';
  const record = { ...lead, supplier, notes, whatsappProof: 'Opt-in' };
  expect(splitDraft(notes)).toEqual({ notes: 'Riservato\n\n\nNota interna', draft });
  const { rerender } = render(
    <Composer list={[record]} config={config} close={vi.fn()} busy={false} submit={vi.fn()} />,
  );
  const url = new URL(screen.getByTestId('staff-crm-whatsapp').getAttribute('href')!);
  expect(url.origin + url.pathname).toBe('https://wa.me/393301234567');
  expect(url.searchParams.get('text')).toBe(draft);
  rerender(<WhatsAppChat record={{ ...record, whatsapp: '' }} />);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(draft);
});

it('does not include incomplete note blocks in WhatsApp messages', () => {
  const notes = 'Proposta WhatsApp · Design Partner\nSegreto';
  expect(splitDraft(notes)).toEqual({ notes, draft: '' });
});
