/**
 * Deterministic identicon avatars generated from a wallet address / public
 * key. Pure functions only — no DOM, no network — so the same address
 * always produces the exact same SVG on the server, the client and in tests.
 *
 * The pattern is a 5x5 grid mirrored around its vertical axis (so only the
 * left 3 columns are derived from the hash), drawn in a single mid-lightness
 * colour on a translucent tint of the same hue. Mid lightness/saturation keeps
 * contrast acceptable on both the light and dark themes without needing to
 * know which one is active.
 */

const GRID_SIZE = 5;
const HALF_COLUMNS = Math.ceil(GRID_SIZE / 2);

/** 32-bit FNV-1a hash of a string. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Small deterministic PRNG (xorshift32) seeded from the address hash so we
 * get more than 32 bits of variation for the grid + colour.
 */
function createRandom(seed: number): () => number {
  let state = seed || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x100000000;
  };
}

export interface IdenticonData {
  /** Hue (0-359) of the foreground colour. */
  hue: number;
  /** Foreground colour, e.g. `hsl(210, 60%, 50%)`. */
  color: string;
  /** Background tint, a translucent version of the foreground hue. */
  background: string;
  /** GRID_SIZE x GRID_SIZE grid of filled cells, row-major. */
  cells: boolean[][];
}

/** Normalises an address so `0xABC` and `0xabc` (or stray spaces) match. */
export function normalizeIdenticonSeed(address: string): string {
  return address.trim().toLowerCase();
}

/** Derives the colour and mirrored cell grid for an address. */
export function getIdenticonData(address: string): IdenticonData {
  const seed = normalizeIdenticonSeed(address);
  const random = createRandom(fnv1a(seed));

  const hue = Math.floor(random() * 360);
  const saturation = 55 + Math.floor(random() * 15); // 55-69%
  const lightness = 48 + Math.floor(random() * 8); // 48-55%

  const cells: boolean[][] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    const half: boolean[] = [];
    for (let col = 0; col < HALF_COLUMNS; col++) {
      half.push(random() >= 0.5);
    }
    const mirrored = half.slice(0, GRID_SIZE - HALF_COLUMNS).reverse();
    cells.push([...half, ...mirrored]);
  }

  // Never render an empty avatar: fall back to the centre column.
  if (!cells.some((row) => row.some(Boolean))) {
    const centre = Math.floor(GRID_SIZE / 2);
    for (const row of cells) row[centre] = true;
  }

  return {
    hue,
    color: `hsl(${hue}, ${saturation}%, ${lightness}%)`,
    background: `hsla(${hue}, ${saturation}%, ${lightness}%, 0.18)`,
    cells,
  };
}

/**
 * Builds a standalone SVG string for the address. `size` is the rendered
 * width/height in pixels; the viewBox is fixed so the output scales cleanly.
 */
export function generateIdenticonSvg(address: string, size = 32): string {
  const { color, background, cells } = getIdenticonData(address);
  const padding = 1;
  const viewBox = GRID_SIZE + padding * 2;

  const rects: string[] = [];
  cells.forEach((row, y) => {
    row.forEach((filled, x) => {
      if (filled) {
        rects.push(`<rect x="${x + padding}" y="${y + padding}" width="1" height="1"/>`);
      }
    });
  });

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${viewBox} ${viewBox}" shape-rendering="crispEdges">` +
    `<rect width="${viewBox}" height="${viewBox}" fill="${background}"/>` +
    `<g fill="${color}">${rects.join("")}</g>` +
    `</svg>`
  );
}

/** The identicon as a `data:` URI usable directly in an `<img src>`. */
export function identiconDataUri(address: string, size = 32): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(generateIdenticonSvg(address, size))}`;
}
