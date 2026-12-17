import type { GuideBlock, GuideMedia, GuideRun } from './house-guide-fields';

export const guideStyles = { bold: 1, italic: 2, underline: 4, strike: 8 } as const;

export function webUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048 || /\s/.test(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Ordinary clipboard text is not necessarily a URL. */ }
}

export function videoEmbed(src: string) {
  const url = new URL(src);
  const host = url.hostname.replace(/^www\./, '');
  const id = host === 'youtu.be' ? url.pathname.slice(1)
    : ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)
      ? url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)$/)?.[1] : null;
  if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
  const vimeo = ['vimeo.com', 'player.vimeo.com'].includes(host) && url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
}

const sharePages = ['sharepoint.com', 'onedrive.live.com', '1drv.ms', 'drive.google.com', 'dropbox.com', 'icloud.com'];

export function sharePage(src: string) {
  const host = new URL(src).hostname;
  return sharePages.some(domain => host === domain || host.endsWith('.' + domain));
}

export function mediaKind(src: string): 'image' | 'video' | undefined {
  if (videoEmbed(src)) return 'video';
  // Cloud storage share links open a viewer page that may require sign-in, even when the path ends with the file name.
  if (sharePage(src)) return;
  const url = new URL(src);
  const name = url.pathname + '.' + (url.searchParams.get('format') ?? url.searchParams.get('fm') ?? '');
  if (/\.(?:jpg|jpeg|png|webp|gif|avif|bmp)(?:\.|$)/i.test(name)) return 'image';
  if (/\.(?:mp4|webm|mov|m4v|ogv)(?:\.|$)/i.test(name)) return 'video';
}

export function standaloneVideo(runs: (GuideRun & { text?: string })[]) {
  if (runs.some(run => run.file || run.src)) return;
  const text = runs.map(run => run.text ?? '').join('').trim();
  const links = new Set(runs.filter(run => run.text?.trim()).map(run => run.href ?? ''));
  const [href] = links;
  const url = webUrl(links.size === 1 && href ? href : text);
  return url && mediaKind(url) === 'video' ? url : undefined;
}

export function sectionLayout(text: string, stored: GuideBlock[] | undefined, media: GuideMedia[]) {
  const lines = text.split('\n');
  const blocks = stored?.map(block => ({ ...block, runs: [...block.runs] })) ??
    lines.map(line => ({ type: 'paragraph' as const, runs: line ? [{ size: line.length } as GuideRun] : [] }));
  const referenced = new Set(blocks.flatMap(block => block.runs.map(run => run.file)));
  for (const file of media) {
    if (!referenced.has(file.id)) blocks[blocks.length - 1].runs.push({ file: file.id });
  }
  // A translated section can have different paragraph and word lengths. Keep all its prose and media in reading order.
  const originalLengths = blocks.map(block => block.runs.reduce((n, run) => n + (run.size ?? 0), 0));
  const projected = lines.length === blocks.length ? lines : distribute(text, originalLengths);
  return blocks.map((block, index) => {
    const textRuns = block.runs.filter(run => !run.file && !run.src);
    const pieces = distribute(projected[index], textRuns.map(run => run.size ?? 0));
    let i = 0;
    const runs = block.runs.map(run => ({ ...run, text: run.file || run.src ? '' : pieces[i++] }));
    if (!textRuns.length && projected[index]) runs.unshift({ text: projected[index], size: projected[index].length });
    return { type: block.type, runs };
  });
}

function distribute(text: string, sizes: number[]) {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  let used = 0;
  let start = 0;
  return sizes.map((size, index) => {
    used += size;
    let end = index === sizes.length - 1 ? text.length : Math.round(used * text.length / (total || 1));
    if (total !== text.length && end > start && end < text.length) {
      while (end < text.length && /\S/.test(text[end]) && /\S/.test(text[end - 1])) end++;
    }
    end = Math.max(start, end);
    const part = text.slice(start, end);
    start = end;
    return part;
  });
}
