import { DOMParser as GuideParser, type Node } from '@tiptap/pm/model';
import type { EditorView, NodeView } from '@tiptap/pm/view';
import { sanitizeGuideClipboard } from '@/lib/sanitize-html';
import { ApiClient } from '@/api/client';
import { mediaKind, videoEmbed, webUrl } from '@/features/guest-portal/guide-layout';
import type { GuideContent, GuideMedia, HouseGuide } from '@/features/guest-portal/house-guide-fields';
import { schema } from './guide-editor-schema';

export type PendingGuideFile = File | GuideMedia;

export interface GuideContentDraft {
  endpoint: string;
  content: GuideContent;
  pending: ReadonlyMap<string, PendingGuideFile>;
  update: (content: GuideContent, added?: Map<string, PendingGuideFile>, fields?: Partial<HouseGuide>) => void;
}
export interface MediaSource { item: GuideMedia; file?: PendingGuideFile }

export function previewMedia(node: Node, endpoint: string, source: MediaSource | undefined, title: string): NodeView {
  const src = webUrl(node.attrs.src);
  const embed = src && videoEmbed(src);
  const video = node.attrs.kind === 'video' || source?.item.contentType.startsWith('video/');
  const dom = document.createElement(embed ? 'iframe' : video ? 'video' : 'img');
  const name = source?.item.name ?? title;
  dom.setAttribute('aria-label', name);
  if (dom instanceof HTMLImageElement) { dom.alt = name; dom.loading = 'lazy'; }
  if (dom instanceof HTMLVideoElement) { dom.controls = true; dom.playsInline = true; dom.preload = 'metadata'; }
  if (dom instanceof HTMLIFrameElement) { dom.title = name; dom.className = 'guide-embed'; dom.loading = 'lazy'; }
  const controller = new AbortController();
  let objectUrl: string | undefined;
  let observer: IntersectionObserver | undefined;
  if (src) dom.src = embed || src;
  else if (source) {
    const load = async () => {
      try {
        const blob = source.file instanceof File ? source.file : await ApiClient.getBlob(`${endpoint}/media/${source.file?.id ?? source.item.id}`, { signal: controller.signal });
        if (controller.signal.aborted || !URL.createObjectURL) return;
        objectUrl = URL.createObjectURL(blob);
        dom.src = objectUrl;
      } catch { if (!controller.signal.aborted) dom.title = name; }
    };
    if (!(source.file instanceof File) && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer?.disconnect();
        void load();
      });
      observer.observe(dom);
    } else void load();
  }
  return { dom, destroy() { observer?.disconnect(); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); } };
}

const fileTypes: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4' };
function pastedFile(file: File, section: string): MediaSource | undefined {
  const type = file.type || fileTypes[file.name.split('.').pop()?.toLowerCase() ?? ''];
  if (!Object.values(fileTypes).includes(type) || !file.size || file.size > 32 * 1024 ** 2 || file.name.length > 180) return;
  const id = crypto.randomUUID();
  const name = file.name || `${id}.${type.split('/')[1]}`;
  return { file, item: { id, name, section, contentType: type } };
}

function clipboardFile(src: string): File | undefined {
  const match = /^data:(image\/(?:jpeg|png|webp)|video\/mp4);base64,/i.exec(src);
  if (!match) return;
  const encoded = src.slice(match[0].length);
  if (encoded.length > 4 * Math.ceil(32 * 1024 ** 2 / 3)) return;
  try {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    return new File([bytes], `${crypto.randomUUID()}.${match[1].split('/')[1]}`, { type: match[1].toLowerCase() });
  } catch { return; }
}

function pasteAddress(view: EditorView, src: string) {
  const kind = mediaKind(src);
  if (kind) {
    view.dispatch(view.state.tr.replaceSelectionWith(schema.nodes.media.create({ src, kind }), false).scrollIntoView());
    return;
  }
  const pasteId = crypto.randomUUID();
  const link = schema.marks.link.create({ href: src, pasteId });
  view.dispatch(view.state.tr.replaceSelectionWith(schema.text(src, [link]), false));
  // Extensionless CDN links often do not permit a cross-origin HEAD request. Let the browser's media decoders identify them.
  const img = new Image();
  const video = document.createElement('video');
  const cleanup = () => {
    img.onload = img.onerror = video.onloadedmetadata = video.onerror = null;
    clearTimeout(timer);
    video.removeAttribute('src');
    img.removeAttribute('src');
  };
  const timer = setTimeout(cleanup, 10000);
  function resolve(kind: 'image' | 'video') {
    cleanup();
    if (view.isDestroyed || !view.editable) return;
    let position: number | undefined;
    view.state.doc.descendants((node, pos) => {
      if (node.text === src && node.marks.some(mark => mark.attrs.pasteId === pasteId)) position = pos;
    });
    if (position !== undefined) view.dispatch(view.state.tr.replaceWith(position, position + src.length, schema.nodes.media.create({ src, kind })));
  }
  img.onload = () => resolve('image');
  img.onerror = () => { video.preload = 'metadata'; video.src = src; };
  video.onloadedmetadata = () => resolve('video');
  video.onerror = cleanup;
  img.src = src;
}

export function pasteGuideContent(view: EditorView, event: ClipboardEvent,
  props: GuideContentDraft & { disabled: boolean; section: string }, sources: Map<string, MediaSource>, setError: (key: string) => void) {
  const data = event.clipboardData;
  if (!data || props.disabled) return false;
  const files = Array.from(data.files ?? []);
  if (!files.length) {
    for (const item of Array.from(data.items ?? [])) {
      const file = item.kind === 'file' && item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (files.length) {
    event.preventDefault();
    const items = files.map(file => pastedFile(file, props.section));
    if (items.some(item => !item)) { setError('fileError'); return true; }
    const nodes = items.map(source => {
      sources.set(source!.item.id, source!);
      return schema.nodes.media.create({ file: source!.item.id });
    });
    view.dispatch(view.state.tr.replaceWith(view.state.selection.from, view.state.selection.to, nodes).scrollIntoView());
    return true;
  }
  const plain = (data.getData('text/plain') || data.getData('text/uri-list')).trim();
  const href = webUrl(plain);
  const html = data.getData('text/html');
  if (html.includes('data-guide-file') || /<(?:img|video|source)\b[^>]*\bsrc=["']data:/i.test(html)) {
    event.preventDefault();
    const template = document.createElement('template');
    template.innerHTML = sanitizeGuideClipboard(html);
    for (const el of template.content.querySelectorAll<HTMLElement>('[data-guide-file]')) {
      const id = el.dataset.guideFile;
      const original = props.content.media.find(item => item.id === id) ?? sources.get(id ?? '')?.item;
      if (!original) { setError('copyFile'); return true; }
      if (original.section !== props.section) {
        const copy = { ...original, section: props.section, id: crypto.randomUUID() };
        sources.set(copy.id, { item: copy, file: props.pending.get(original.id) ?? original });
        el.dataset.guideFile = copy.id;
      }
    }
    for (const el of template.content.querySelectorAll('img[src^="data:"], video[src^="data:"], video source[src^="data:"]')) {
      const file = clipboardFile(el.getAttribute('src') ?? '');
      const source = file && pastedFile(file, props.section);
      if (!source) { setError('fileError'); return true; }
      sources.set(source.item.id, source);
      const placeholder = document.createElement('span');
      placeholder.dataset.guideFile = source.item.id;
      (el.closest('video') ?? el).replaceWith(placeholder);
    }
    view.dispatch(view.state.tr.replaceSelection(GuideParser.fromSchema(schema).parseSlice(template.content)).scrollIntoView());
    return true;
  }
  if (href && !/<(?:img|video)\b/i.test(html)) {
    event.preventDefault();
    pasteAddress(view, href);
    return true;
  }
  return false;
}
