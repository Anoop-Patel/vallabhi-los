/**
 * Checks the file's first bytes, not just the browser-supplied MIME type, so a
 * renamed executable can't be stored as "pan.pdf".
 */
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
}

export const ALLOWED_MIME_TYPES = Object.keys(SIGNATURES)

/** The MIME type the content really is (among the allowed ones), or null. */
export function detectMimeType(content: Buffer): string | null {
  return ALLOWED_MIME_TYPES.find((type) => SIGNATURES[type]!(content)) ?? null
}
