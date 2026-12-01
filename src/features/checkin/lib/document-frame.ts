/** Guide coordinates shared by the overlay and the frame detector. */
export const DOCUMENT_GUIDE = { left: 0.08, right: 0.92, top: 0.12, bottom: 0.88 };

type Line = { start: number; end: number; direction: number; score: number };

/** Looks for a continuous contrast edge across the middle of the guide. */
function findEdge(
  across: number,
  depth: number,
  min: number,
  max: number,
  pixel: (across: number, depth: number) => number,
): Line | undefined {
  const first = Math.round(across * 0.34);
  const last = Math.round(across * 0.66);
  let best: Line | undefined;
  for (let center = Math.ceil(depth * min); center <= Math.floor(depth * max); center++) {
    for (const slope of [-0.22, -0.15, -0.075, 0, 0.075, 0.15, 0.22]) {
      let positive = 0;
      let negative = 0;
      for (let x = first; x <= last; x += 2) {
        const y = Math.round(center + (x - across / 2) * slope);
        const contrast = pixel(x, y + 2) - pixel(x, y - 2);
        if (contrast > 24) positive++;
        if (contrast < -24) negative++;
      }
      const score = Math.max(positive, negative);
      if (score < (Math.floor((last - first) / 2) + 1) * 0.78 || (best && score <= best.score)) continue;
      best = { start: center - across * slope / 2, end: center + across * slope / 2, direction: positive > negative ? 1 : -1, score };
    }
  }
  return best;
}

function intersection(horizontal: Line, vertical: Line, width: number, height: number) {
  const rise = (horizontal.end - horizontal.start) / width;
  const run = (vertical.end - vertical.start) / height;
  const x = (vertical.start + horizontal.start * run) / (1 - rise * run);
  return { x, y: horizontal.start + x * rise };
}

/** Requires four opposing edges with corners inside the guide, clear of the camera frame boundary. */
export function documentCorners({ data, width, height }: ImageData) {
  const luminance = new Uint8Array(width * height);
  for (let index = 0; index < luminance.length; index++) {
    const offset = index * 4;
    luminance[index] = (data[offset] * 77 + data[offset + 1] * 150 + data[offset + 2] * 29) >> 8;
  }
  const horizontal = (x: number, y: number) => luminance[y * width + x];
  const vertical = (y: number, x: number) => horizontal(x, y);
  const top = findEdge(width, height, DOCUMENT_GUIDE.top, 0.33, horizontal);
  const bottom = findEdge(width, height, 0.67, DOCUMENT_GUIDE.bottom, horizontal);
  const left = findEdge(height, width, DOCUMENT_GUIDE.left, 0.28, vertical);
  const right = findEdge(height, width, 0.72, DOCUMENT_GUIDE.right, vertical);
  if (!top || !bottom || !left || !right || top.direction === bottom.direction || left.direction === right.direction) return null;

  const corners = [
    intersection(top, left, width, height), intersection(top, right, width, height),
    intersection(bottom, right, width, height), intersection(bottom, left, width, height),
  ];
  if (!corners.every(({ x, y }) => x > width * DOCUMENT_GUIDE.left && x < width * DOCUMENT_GUIDE.right
    && y > height * DOCUMENT_GUIDE.top && y < height * DOCUMENT_GUIDE.bottom)) return null;

  // Check the contrast near the ends as well so unrelated lines in the middle do not form a document.
  const edges = [top, right, bottom, left];
  const supported = corners.every((start, index) => {
    const end = corners[(index + 1) % corners.length];
    const isHorizontal = index % 2 === 0;
    const pixel = isHorizontal ? horizontal : vertical;
    return [0.12, 0.22, 0.78, 0.88].filter(fraction => {
      const x = Math.round(start.x + (end.x - start.x) * fraction);
      const y = Math.round(start.y + (end.y - start.y) * fraction);
      const across = isHorizontal ? x : y;
      const depth = isHorizontal ? y : x;
      return (pixel(across, depth + 3) - pixel(across, depth - 3)) * edges[index].direction > 18;
    }).length >= 3;
  });
  return supported ? corners : null;
}
