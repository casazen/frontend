import { Fragment, type ReactNode } from 'react';
import { guideStyles, sectionLayout, standaloneVideo, videoEmbed, webUrl } from './guide-layout';
import type { GuideBlock, GuideMedia } from './house-guide-fields';

export function GuideRichContent({ text, blocks, media, fileUrl, label }: {
  text: string; blocks: GuideBlock[]; media: GuideMedia[]; fileUrl: (id: string) => string; label: string;
}) {
  const content = sectionLayout(text, blocks, media);
  const rows = content.map(({ type, runs }, index) => {
    const linkedVideo = standaloneVideo(runs);
    const children = linkedVideo ? [player(0, linkedVideo, label, true, true)] : runs.map((run, i) => {
      const file = media.find(item => item.id === run.file);
      const src = file ? fileUrl(file.id) : webUrl(run.src);
      if (src) return player(i, src, file?.name ?? label, !file, file ? file.contentType.startsWith('video/') : run.kind === 'video');
      let child: ReactNode = run.text;
      const style = run.style ?? 0;
      if (style & guideStyles.bold) child = <strong>{child}</strong>;
      if (style & guideStyles.italic) child = <em>{child}</em>;
      if (style & guideStyles.underline) child = <u>{child}</u>;
      if (style & guideStyles.strike) child = <s>{child}</s>;
      const href = webUrl(run.href);
      return <Fragment key={i}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{child}</a> : child}</Fragment>;
    });
    const Tag = ({ heading2: 'h2', heading3: 'h3', heading4: 'h4', quote: 'blockquote', bullet: 'li', number: 'li', paragraph: 'p' } as const)[type];
    return <Tag key={index}>{children}</Tag>;
  });
  const groups: ReactNode[] = [];
  for (let i = 0; i < rows.length; i++) {
    const type = content[i].type;
    if (type !== 'number' && type !== 'bullet') { groups.push(rows[i]); continue; }
    const start = i;
    while (i + 1 < rows.length && content[i + 1].type === type) i++;
    const List = type === 'number' ? 'ol' : 'ul';
    groups.push(<List key={start}>{rows.slice(start, i + 1)}</List>);
  }
  return <div className="guide-prose max-w-prose pb-4 ps-8">{groups}</div>;
}

function player(key: number, src: string, name: string, external: boolean, video: boolean) {
  const embed = external && videoEmbed(src);
  // The guest page sends no Referer because its URL carries the stay token; YouTube refuses an embed without one (error 153),
  // so the player gets the origin alone, never the path.
  if (embed) return <iframe key={key} src={embed} title={name} loading="lazy" allowFullScreen referrerPolicy="strict-origin" className="guide-embed" />;
  return video
    ? <video key={key} src={src} controls playsInline preload="none" aria-label={name} />
    : <img key={key} src={src} loading="lazy" alt={name} />;
}
