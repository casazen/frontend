import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { baseKeymap, chainCommands, createParagraphNear, liftEmptyBlock, newlineInCode, setBlockType, splitBlockAs, toggleMark } from '@tiptap/pm/commands';
import { history, redo, undo } from '@tiptap/pm/history';
import { keymap } from '@tiptap/pm/keymap';
import { EditorState, type Command } from '@tiptap/pm/state';
import { EditorView } from '@tiptap/pm/view';
import { Bold, Italic, Underline, Strikethrough, List, ListOrdered, Quote, Link, Unlink, RemoveFormatting, Undo2, Redo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { sanitizeGuideClipboard } from '@/lib/sanitize-html';
import { mediaKind, sharePage, webUrl } from '@/features/guest-portal/guide-layout';
import type { GuideBlockType } from '@/features/guest-portal/house-guide-fields';
import { editorDocument, readDocument, schema } from './guide-editor-schema';
import { pasteGuideContent, previewMedia, type GuideContentDraft, type MediaSource, type PendingGuideFile } from './guide-editor-media';
import '@/features/guest-portal/guide-prose.css';

type Props = GuideContentDraft & { id: string; section: string; title: string; text: string; maxLength: number; disabled: boolean };
const icons = { bold: Bold, italic: Italic, underline: Underline, strike: Strikethrough, bullet: List, number: ListOrdered, quote: Quote,
  link: Link, unlink: Unlink, clear: RemoveFormatting, undo: Undo2, redo: Redo2 };
type Action = keyof typeof icons;
const paragraphStyles = ['paragraph', 'heading2', 'heading3', 'heading4'] satisfies GuideBlockType[];
const split = splitBlockAs((node, atEnd) => atEnd && ['bullet', 'number'].includes(node.type.name) ? { type: node.type } : null);
const enter: Command = (state, dispatch, view) => {
  const parent = state.selection.$from.parent;
  if (!parent.content.size && parent.type !== schema.nodes.paragraph) return setBlockType(schema.nodes.paragraph)(state, dispatch);
  return chainCommands(newlineInCode, createParagraphNear, liftEmptyBlock, split)(state, dispatch, view);
};

function documentFor(props: Props) {
  return editorDocument(props.text, props.content.layout?.[props.section], props.content.media.filter(item => item.section === props.section));
}

export function GuideRichEditor(props: Props) {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const latest = useRef(props);
  const [active, setActive] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const prefix = 'guestPortal.guide.format.';
  useLayoutEffect(() => { latest.current = props; });

  useEffect(() => {
    const initial = latest.current;
    const sources = new Map<string, MediaSource>();
    for (const item of initial.content.media) sources.set(item.id, { item, file: initial.pending.get(item.id) });
    const keys = keymap({ 'Mod-b': toggleMark(schema.marks.bold), 'Mod-i': toggleMark(schema.marks.italic), 'Mod-u': toggleMark(schema.marks.underline),
      'Mod-z': undo, 'Shift-Mod-z': redo, 'Mod-y': redo, Enter: enter, 'Shift-Enter': enter });
    const view: EditorView = new EditorView(host.current, {
      state: EditorState.create({ doc: documentFor(initial), plugins: [history(), keys, keymap(baseKeymap)] }),
      editable: () => !latest.current.disabled,
      attributes: () => ({ id: latest.current.id, role: 'textbox', 'aria-label': latest.current.title, 'aria-multiline': 'true',
        class: 'guide-prose min-h-40 px-3 py-3 text-sm outline-none sm:min-h-48' }),
      transformPastedHTML: sanitizeGuideClipboard,
      nodeViews: { media: node => previewMedia(node, initial.endpoint, sources.get(node.attrs.file), latest.current.title) },
      handleDOMEvents: {
        paste: (view, event) => pasteGuideContent(view, event, latest.current, sources, setError),
      },
      dispatchTransaction(tr) {
        const p = latest.current;
        const state = view.state.apply(tr);
        if (tr.docChanged) {
          if (p.disabled) return;
          const { text, layout, ids, remoteCount } = readDocument(state.doc);
          if (text.length > p.maxLength) { setError('textLimit'); return; }
          const otherMedia = p.content.media.filter(item => item.section !== p.section);
          const otherLinks = Object.entries(p.content.layout ?? {}).filter(([id]) => id !== p.section)
            .flatMap(([, blocks]) => blocks.flatMap(block => block.runs)).filter(run => run.src).length;
          const media = [...ids].flatMap(id => {
            const item = sources.get(id)?.item;
            return item?.section === p.section ? [item] : [];
          });
          if (ids.size !== media.length) { setError('copyFile'); return; }
          const added = new Map<string, PendingGuideFile>();
          for (const id of ids) { const file = sources.get(id)?.file; if (file) added.set(id, file); }
          const bytes = [...p.pending].filter(([id]) => otherMedia.some(item => item.id === id)).concat([...added]).reduce((n, [, f]) => n + (f instanceof File ? f.size : 0), 0);
          if (otherMedia.length + ids.size + otherLinks + remoteCount > 24 || bytes > 64 * 1024 ** 2) { setError('uploadLimit'); return; }
          setError('');
          const custom = p.content.sections.some(s => s.id === p.section);
          const sections = custom ? p.content.sections.map(s => s.id === p.section ? { ...s, text } : s) : p.content.sections;
          p.update({ sections, media: [...otherMedia, ...media], layout: { ...p.content.layout, [p.section]: layout } }, added,
            custom ? undefined : { [p.section]: text });
        }
        view.updateState(state);
        const { from, to, $from, empty } = state.selection;
        const marks = Object.entries(schema.marks).filter(([, type]) => empty ? type.isInSet(state.storedMarks ?? $from.marks()) : state.doc.rangeHasMark(from, to, type));
        setActive([$from.parent.type.name, ...marks.map(([name]) => name)]);
      },
    });
    viewRef.current = view;
    return () => { viewRef.current = null; view.destroy(); };
  }, [props.section, props.endpoint]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    // Keep the browser selection, composition and undo history when the parent echoes our transaction.
    const p = latest.current;
    const media = p.content.media.filter(item => item.section === p.section);
    const doc = editorDocument(p.text, p.content.layout?.[p.section], media);
    const typed = readDocument(view.state.doc);
    // Compare what each side would display, so an address still being typed is not replaced by a player under the cursor.
    const current = readDocument(editorDocument(typed.text, typed.layout, media));
    const next = readDocument(doc);
    if (current.text !== next.text || JSON.stringify(current.layout) !== JSON.stringify(next.layout)) {
      view.updateState(EditorState.create({ doc, plugins: view.state.plugins }));
    }
    view.setProps({});
  }, [props.text, props.content, props.disabled, props.title]);

  const shareLink = (props.content.layout?.[props.section] ?? []).some(block => block.runs.some(run => run.href && sharePage(run.href)))
    || props.text.split(/\s+/).some(word => { const url = webUrl(word); return url && sharePage(url); });

  function run(command: Command) {
    const view = viewRef.current;
    if (view && !props.disabled) { command(view.state, view.dispatch, view); view.focus(); }
  }
  function action(name: Action) {
    const mark = schema.marks[name];
    if (mark && name !== 'link') { run(toggleMark(mark)); return; }
    if (name === 'undo' || name === 'redo') { run(name === 'undo' ? undo : redo); return; }
    if (name === 'link') {
      const selection = viewRef.current?.state.selection;
      const href = selection?.$from.marks().find(mark => mark.type === schema.marks.link)?.attrs.href;
      setLink(href ?? ''); return;
    }
    if (name === 'unlink' || name === 'clear') {
      run((state, dispatch) => {
        const { from, to, empty } = state.selection;
        let tr = state.tr.removeMark(from, to, name === 'unlink' ? schema.marks.link : undefined);
        if (empty) {
          if (name === 'unlink') {
            const { $from } = state.selection;
            const child = $from.parent.childAfter($from.parentOffset);
            const before = $from.parent.childBefore($from.parentOffset);
            const linked = child.node?.marks.some(m => m.type === schema.marks.link) ? child : before;
            if (linked.node) tr = tr.removeMark($from.start() + linked.offset, $from.start() + linked.offset + linked.node.nodeSize, schema.marks.link);
          }
          tr = name === 'clear' ? tr.setStoredMarks([]) : tr.removeStoredMark(schema.marks.link);
        }
        if (name === 'clear') tr = tr.setBlockType(from, to, schema.nodes.paragraph);
        dispatch?.(tr); return true;
      });
      return;
    }
    run(setBlockType(schema.nodes[active.includes(name) ? 'paragraph' : name]));
  }

  return <div className="grid min-w-0 content-start gap-2">
    <span className="text-sm font-medium" onClick={() => viewRef.current?.focus()}>{props.title}</span>
    <div className="rounded-lg border bg-background focus-within:border-ring">
      <div role="toolbar" aria-label={t(prefix + 'toolbar')} className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1">
        <select aria-label={t(prefix + 'style')} disabled={props.disabled} className="max-w-28 rounded bg-transparent p-1 text-xs"
          value={active.find(v => v === 'paragraph' || v.startsWith('heading')) ?? 'paragraph'}
          onChange={event => run(setBlockType(schema.nodes[event.target.value]))}>
          {paragraphStyles.map(type => <option key={type} value={type}>{t(prefix + type)}</option>)}
        </select>
        {Object.entries(icons).map(([key, Icon]) => {
          const name = key as Action;
          const toggle = ['bold', 'italic', 'underline', 'strike', 'bullet', 'number', 'quote'].includes(name);
          return <button type="button" key={name} title={t(prefix + name)} aria-label={t(prefix + name)}
            aria-pressed={toggle ? active.includes(name) : undefined} disabled={props.disabled}
            className="rounded p-1.5 hover:bg-muted focus-visible:outline-ring aria-pressed:bg-accent"
            onMouseDown={event => event.preventDefault()} onClick={() => action(name)}><Icon className="size-3.5" aria-hidden="true" /></button>;
        })}
      </div>
      {link !== null && <div className="flex flex-wrap gap-2 border-b p-2 text-sm">
        <input type="url" autoFocus aria-label={t(prefix + 'address')} placeholder="https://" value={link} className="min-w-0 flex-1 rounded border px-2" onChange={e => setLink(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') { setLink(null); viewRef.current?.focus(); } if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.parentElement?.querySelector('button')?.click(); } }} />
        <button type="button" disabled={!webUrl(link)} onClick={() => {
          const href = webUrl(link);
          if (!href) return;
          run((state, dispatch) => {
            const mark = schema.marks.link.create({ href });
            const { from, to, empty } = state.selection;
            const kind = empty && mediaKind(href);
            const inserted = kind ? schema.nodes.media.create({ src: href, kind }) : schema.text(href, [mark]);
            dispatch?.(empty ? state.tr.replaceSelectionWith(inserted, false) : state.tr.addMark(from, to, mark));
            return true;
          });
          setLink(null);
        }}>{t(prefix + 'apply')}</button>
        <button type="button" onClick={() => { setLink(null); viewRef.current?.focus(); }}>{t(prefix + 'cancel')}</button>
      </div>}
      <div ref={host} />
    </div>
    {shareLink && <p className="text-sm text-muted-foreground">{t('guestPortal.guide.shareLink')}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{t('guestPortal.guide.' + error, { count: props.maxLength })}</p>}
  </div>;
}
