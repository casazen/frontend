export type PromoTemplate = 'discount' | 'offer' | 'event';
export type PromoFormat = 'portrait' | 'square';

export const PROMO_TEMPLATES: readonly PromoTemplate[] = ['discount', 'offer', 'event'];
export const PROMO_FORMATS: readonly PromoFormat[] = ['portrait', 'square'];

// Instagram's feed sizes: 4:5 takes the most room on a phone, 1:1 fits every network and the e-mail cover.
export const PROMO_SIZE: Record<PromoFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
};

export interface PromoSpec {
  template: PromoTemplate;
  format: PromoFormat;
  color: string;
  headline: string;
  title: string;
  subtitle: string;
}

export interface PromoText {
  text: string;
  size: number;
  weight: number;
}

const FONT = "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MARGIN = 96;

export function fontOf(size: number, weight: number): string {
  return `${weight} ${size}px ${FONT}`;
}

// Word by word, so a long title goes on the next line instead of out of the picture; a word longer than the line is left whole.
export function wrapText(text: string, maxWidth: number, measure: (value: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function promoBlocks(spec: PromoSpec): PromoText[] {
  const headlineSize = spec.template === 'discount' ? 260 : 150;
  return [
    { text: spec.headline.trim(), size: headlineSize, weight: 800 },
    { text: spec.title.trim(), size: 72, weight: 700 },
    { text: spec.subtitle.trim(), size: 44, weight: 500 },
  ].filter((block) => block.text.length > 0);
}

function coverDraw(ctx: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, width: number, height: number) {
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

// With a photo behind, the text sits on a dark veil so it reads on any picture; without one, on the brand colour.
export function drawPromo(ctx: CanvasRenderingContext2D, spec: PromoSpec, background: (CanvasImageSource & { width: number; height: number }) | null) {
  const { width, height } = PROMO_SIZE[spec.format];
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = spec.color;
  ctx.fillRect(0, 0, width, height);
  if (background) {
    coverDraw(ctx, background, width, height);
    const veil = ctx.createLinearGradient(0, height * 0.25, 0, height);
    veil.addColorStop(0, 'rgba(0,0,0,0.05)');
    veil.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }

  const maxWidth = width - MARGIN * 2;
  const laid = promoBlocks(spec).map((block) => {
    ctx.font = fontOf(block.size, block.weight);
    return { block, lines: wrapText(block.text, maxWidth, (value) => ctx.measureText(value).width) };
  });
  const gap = 28;
  const total = laid.reduce((sum, item) => sum + item.lines.length * item.block.size * 1.1, 0) + gap * Math.max(0, laid.length - 1);
  let y = background ? height - MARGIN - total : (height - total) / 2;

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (!background) {
    ctx.fillRect(MARGIN, y - 48, 120, 12);
  }
  for (const item of laid) {
    ctx.font = fontOf(item.block.size, item.block.weight);
    for (const line of item.lines) {
      ctx.fillText(line, MARGIN, y, maxWidth);
      y += item.block.size * 1.1;
    }
    y += gap;
  }
}
