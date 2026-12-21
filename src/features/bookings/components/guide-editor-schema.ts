import { Schema, type Mark, type Node as ProseNode, type NodeSpec } from '@tiptap/pm/model';
import { guideStyles, sectionLayout, standaloneVideo, webUrl } from '@/features/guest-portal/guide-layout';
import type { GuideBlock, GuideBlockType, GuideMedia, GuideRun } from '@/features/guest-portal/house-guide-fields';

const blockTags: Record<GuideBlockType, string> = {
  paragraph: 'p', heading2: 'h2', heading3: 'h3', heading4: 'h4', quote: 'blockquote', bullet: 'p', number: 'p',
};
const blocks: Record<string, NodeSpec> = {};
for (const [type, tag] of Object.entries(blockTags)) {
  const list = type === 'bullet' || type === 'number';
  blocks[type] = {
    content: 'inline*', group: 'block',
    parseDOM: list ? [{ tag: type === 'number' ? 'ol > li' : 'ul > li' }, { tag: `[data-guide-block="${type}"]`, priority: 60 }] : [{ tag }],
    toDOM: () => [tag, { 'data-guide-block': type }, 0],
  };
}

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' }, ...blocks, text: { group: 'inline' },
    media: {
      inline: true, atom: true, group: 'inline', draggable: false,
      attrs: { file: { default: null }, src: { default: null }, kind: { default: null } },
      parseDOM: [
        { tag: 'span[data-guide-file]', getAttrs: el => ({ file: el.getAttribute('data-guide-file') }) },
        { tag: 'img[src]', getAttrs: el => remote(el.getAttribute('src'), 'image') },
        { tag: 'video', getAttrs: el => remote(el.getAttribute('src') ?? el.querySelector('source')?.getAttribute('src'), 'video') },
      ],
      toDOM: node => node.attrs.src ? [node.attrs.kind === 'video' ? 'video' : 'img', { src: node.attrs.src, controls: node.attrs.kind === 'video' ? '' : undefined }]
        : ['span', { 'data-guide-file': node.attrs.file }],
    },
  },
  marks: {
    bold: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight', getAttrs: v => /^(bold|[6-9]00)$/.test(v) ? null : false }], toDOM: () => ['strong', 0] },
    italic: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM: () => ['em', 0] },
    underline: { parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }], toDOM: () => ['u', 0] },
    strike: { parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }], toDOM: () => ['s', 0] },
    link: {
      attrs: { href: {}, pasteId: { default: null } }, inclusive: false,
      parseDOM: [{ tag: 'a[href]', getAttrs: el => { const href = webUrl(el.getAttribute('href')); return href ? { href } : false; } }],
      toDOM: mark => ['a', { href: mark.attrs.href, rel: 'noopener noreferrer' }, 0],
    },
  },
});

function remote(src: string | null | undefined, kind: string) {
  const url = webUrl(src);
  return url ? { src: url, kind } : false;
}

export function editorDocument(text: string, layout: GuideBlock[] | undefined, media: GuideMedia[]) {
  const blocks = sectionLayout(text, layout, media).map(block => {
    // A video address on its own line is what the guest sees as a player, so the editor shows the same.
    const video = standaloneVideo(block.runs);
    if (video) return schema.nodes[block.type].create(null, schema.nodes.media.create({ src: video, kind: 'video' }));
    return schema.nodes[block.type].create(null, block.runs.flatMap(run => {
      if (run.file || run.src) return [schema.nodes.media.create({ file: run.file, src: run.src, kind: run.kind })];
      if (!run.text) return [];
      const marks: Mark[] = [];
      for (const [key, bit] of Object.entries(guideStyles)) if ((run.style ?? 0) & bit) marks.push(schema.marks[key].create());
      const href = webUrl(run.href);
      if (href) marks.push(schema.marks.link.create({ href }));
      return [schema.text(run.text, marks)];
    }));
  });
  return schema.nodes.doc.create(null, blocks);
}

export function readDocument(doc: ProseNode) {
  const layout: GuideBlock[] = [];
  const lines: string[] = [];
  const ids = new Set<string>();
  let remoteCount = 0;
  doc.forEach(block => {
    const runs: GuideRun[] = [];
    lines.push(block.textContent);
    block.forEach(node => {
      if (node.type === schema.nodes.media) {
        const { file, src, kind } = node.attrs;
        if (file) { ids.add(file); runs.push({ file }); }
        else { remoteCount++; runs.push({ src, kind }); }
      } else {
        const run: GuideRun = { size: node.nodeSize };
        for (const mark of node.marks) {
          if (mark.type === schema.marks.link) run.href = mark.attrs.href;
          else run.style = (run.style ?? 0) | guideStyles[mark.type.name as keyof typeof guideStyles];
        }
        runs.push(run);
      }
    });
    layout.push({ type: block.type.name as GuideBlockType, runs });
  });
  return { layout, text: lines.join('\n'), ids, remoteCount };
}
