import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useCurrentEditor, type Editor } from '@tiptap/react';
import { useEffect } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { EditorBubbleMenu } from '../bubble-menu';
import { EmailEditorShell } from '../editor-shell';
import { LinkForm } from '../link-form';
import { isAllowedLink } from '../link-rules';

let current: Editor | null = null;

function keep(editor: Editor | null) {
  current = editor;
}

function Probe() {
  const { editor } = useCurrentEditor();
  useEffect(() => keep(editor), [editor]);
  return null;
}

async function editorReady() {
  await waitFor(() => expect(current).not.toBeNull());
  return current as Editor;
}

describe('the studio editor', () => {
  // jsdom lays nothing out: the menus ask where the selection is, and get an empty box.
  const layout = { getClientRects: Range.prototype.getClientRects, getBoundingClientRect: Range.prototype.getBoundingClientRect };
  beforeAll(() => {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
  });
  afterAll(() => {
    Range.prototype.getClientRects = layout.getClientRects;
    Range.prototype.getBoundingClientRect = layout.getBoundingClientRect;
  });

  beforeEach(async () => {
    current = null;
    await i18n.changeLanguage('it');
  });

  it('has a toolbar with Italian names and no code or upper case', async () => {
    render(
      <EmailEditorShell initialHtml="<p>Ciao a tutti</p>" onChange={() => undefined}>
        <EditorBubbleMenu />
        <Probe />
      </EmailEditorShell>,
    );
    const editor = await editorReady();
    act(() => {
      editor.chain().focus().setTextSelection({ from: 1, to: 5 }).run();
    });
    for (const name of ['Grassetto', 'Corsivo', 'Sottolineato', 'Barrato', 'Allinea a sinistra', 'Allinea al centro', 'Allinea a destra', 'Aggiungi link']) {
      expect(await screen.findByRole('button', { name, hidden: true })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /code|uppercase/i, hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Tipo di blocco:\s*Testo/, hidden: true }));
    for (const block of ['Titolo', 'Sottotitolo', 'Titoletto', 'Elenco puntato', 'Elenco numerato', 'Citazione']) {
      expect(await screen.findByRole('button', { name: block, hidden: true })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /^(Code|Codice|Title|Bullet List)$/, hidden: true })).toBeNull();
  });

  it('shows the Italian placeholder and hands every change to the studio as body and text', async () => {
    const onChange = vi.fn();
    render(
      <EmailEditorShell initialHtml="" onChange={onChange}>
        <Probe />
      </EmailEditorShell>,
    );
    const editor = await editorReady();
    await waitFor(() => expect(document.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toMatch(/^Scrivi qui/));

    act(() => {
      editor.commands.setContent('<p>Ci vediamo a ottobre</p>', { emitUpdate: true });
    });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const change = onChange.mock.lastCall?.[0] as { html: string; text: string };
    expect(change.text).toContain('Ci vediamo a ottobre');
    expect(change.html).toContain('Ci vediamo a ottobre');
    expect(change.html).not.toMatch(/<html|<head/);
  });

  it('accepts only https and mailto links, like the server', () => {
    expect(isAllowedLink('https://x.it')).toBe(true);
    expect(isAllowedLink('mailto:info@villa.example')).toBe(true);
    expect(isAllowedLink('javascript:alert(1)')).toBe(false);
    expect(isAllowedLink('http://x.it')).toBe(false);
    expect(isAllowedLink('villa.example')).toBe(false);
  });

  it('refuses a link the e-mail would lose and applies an https one to the selection', async () => {
    render(
      <EmailEditorShell initialHtml="<p>Prenota ora</p>" onChange={() => undefined}>
        <Probe />
      </EmailEditorShell>,
    );
    const editor = await editorReady();
    act(() => {
      editor.commands.setTextSelection({ from: 1, to: 12 });
    });
    const onDone = vi.fn();
    render(<LinkForm editor={editor} onDone={onDone} />);
    const field = screen.getByLabelText('Indirizzo del link');

    for (const bad of ['javascript:alert(1)', 'http://x.it']) {
      fireEvent.change(field, { target: { value: bad } });
      fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('https://');
    }
    expect(onDone).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: 'https://x.it' } });
    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
    expect(onDone).toHaveBeenCalled();
    expect(editor.getHTML()).toContain('href="https://x.it"');
  });
});
