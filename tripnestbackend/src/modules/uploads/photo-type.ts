/** The photo formats we keep, recognized by their first bytes (the file name and browser's type can lie). */
const SIGNATURES = [
  { ext: 'jpg', matches: (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: 'png',
    matches: (b: Buffer) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: 'webp',
    matches: (b: Buffer) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
] as const;

/** "jpg", "png" or "webp", or null for anything else (SVG included: it can carry scripts). */
export function photoExtension(bytes: Buffer): string | null {
  return SIGNATURES.find((s) => s.matches(bytes))?.ext ?? null;
}
