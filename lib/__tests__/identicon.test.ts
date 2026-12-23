import { describe, it, expect } from "vitest";
import {
  generateIdenticonSvg,
  getIdenticonData,
  identiconDataUri,
} from "@/lib/identicon";

const ADDRESS_A = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";
const ADDRESS_B = "GCKFBEIYTKP5RDBQMTVVALONAOPBXICILMAH2ELJQ7CS4B4DMTR6BRYP";

describe("identicon", () => {
  it("is deterministic for the same address", () => {
    expect(generateIdenticonSvg(ADDRESS_A)).toBe(generateIdenticonSvg(ADDRESS_A));
    expect(getIdenticonData(ADDRESS_A)).toEqual(getIdenticonData(ADDRESS_A));
  });

  it("ignores case and surrounding whitespace", () => {
    expect(generateIdenticonSvg(`  ${ADDRESS_A.toLowerCase()} `)).toBe(generateIdenticonSvg(ADDRESS_A));
  });

  it("produces different avatars for different addresses", () => {
    expect(generateIdenticonSvg(ADDRESS_A)).not.toBe(generateIdenticonSvg(ADDRESS_B));
  });

  it("builds a horizontally mirrored 5x5 grid with at least one filled cell", () => {
    const { cells } = getIdenticonData(ADDRESS_B);
    expect(cells).toHaveLength(5);
    for (const row of cells) {
      expect(row).toHaveLength(5);
      expect(row[0]).toBe(row[4]);
      expect(row[1]).toBe(row[3]);
    }
    expect(cells.some((row) => row.some(Boolean))).toBe(true);
  });

  it("uses a mid-lightness colour so it reads on light and dark backgrounds", () => {
    const { color } = getIdenticonData(ADDRESS_A);
    const lightness = Number(color.match(/(\d+)%\)$/)?.[1]);
    expect(lightness).toBeGreaterThanOrEqual(40);
    expect(lightness).toBeLessThanOrEqual(60);
  });

  it("renders a self-contained SVG at the requested size", () => {
    const svg = generateIdenticonSvg(ADDRESS_A, 48);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('width="48"');
    expect(svg).toContain('height="48"');
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
  });

  it("encodes a data URI that needs no network request", () => {
    const uri = identiconDataUri(ADDRESS_A);
    expect(uri.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    expect(decodeURIComponent(uri.slice("data:image/svg+xml;utf8,".length))).toBe(generateIdenticonSvg(ADDRESS_A));
  });
});
