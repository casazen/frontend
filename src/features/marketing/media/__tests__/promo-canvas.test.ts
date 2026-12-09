import { describe, expect, it, vi } from 'vitest';
import { PROMO_SIZE, drawPromo, promoBlocks, wrapText, type PromoSpec } from '../promo-canvas';

const measure = (value: string) => value.length * 10;

const spec: PromoSpec = { template: 'discount', format: 'portrait', color: '#225577', headline: '-20%', title: 'Weekend d’autunno in villa', subtitle: '' };

function fakeContext() {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn((value: string) => ({ width: measure(value) })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
  };
}

describe('promo canvas', () => {
  it('wraps words onto new lines and keeps a word longer than the line whole', () => {
    expect(wrapText('uno due tre quattro', 70, measure)).toEqual(['uno due', 'tre', 'quattro']);
    expect(wrapText('supercalifragilistico', 50, measure)).toEqual(['supercalifragilistico']);
    expect(wrapText('riga\naltra', 1000, measure)).toEqual(['riga', 'altra']);
  });

  it('skips empty fields and gives the discount the largest text', () => {
    const blocks = promoBlocks(spec);
    expect(blocks.map((block) => block.text)).toEqual(['-20%', 'Weekend d’autunno in villa']);
    expect(blocks[0].size).toBeGreaterThan(promoBlocks({ ...spec, template: 'offer' })[0].size);
  });

  it('exports the sizes of the social feeds', () => {
    expect(PROMO_SIZE.portrait).toEqual({ width: 1080, height: 1350 });
    expect(PROMO_SIZE.square).toEqual({ width: 1080, height: 1080 });
  });

  it('draws the brand colour, the text inside the margins and the photo under a veil', () => {
    const context = fakeContext();
    drawPromo(context as unknown as CanvasRenderingContext2D, spec, null);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1080, 1350);
    expect(context.drawImage).not.toHaveBeenCalled();
    const texts = context.fillText.mock.calls.map(([text]) => text);
    expect(texts[0]).toBe('-20%');
    for (const [, x, , maxWidth] of context.fillText.mock.calls) {
      expect(x).toBe(96);
      expect(maxWidth).toBe(1080 - 192);
    }

    const withPhoto = fakeContext();
    drawPromo(withPhoto as unknown as CanvasRenderingContext2D, { ...spec, format: 'square' }, { width: 2000, height: 1000 } as unknown as HTMLImageElement);
    expect(withPhoto.drawImage).toHaveBeenCalledWith(expect.anything(), -540, 0, 2160, 1080);
    expect(withPhoto.createLinearGradient).toHaveBeenCalled();
  });
});
