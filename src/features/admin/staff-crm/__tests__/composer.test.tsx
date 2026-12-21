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
    const send = screen.getByRole('button', { name: /Metti in coda/ });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Oggetto'), { target: { value: 'Demo' } });
    fireEvent.change(screen.getByLabelText('Messaggio'), { target: { value: 'Ciao {azienda}' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(send);
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ recipients: { one: 3 }, channel: 'email' }));
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    expect(send).toBeDisabled();
  });
});
