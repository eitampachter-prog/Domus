export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

// The type comes from the file's own bytes, never from what the client claims.
export function sniffMime(bytes) {
  if (bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length > 12 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.length > 12 && bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export const toHex = (buf) => '\\x' + buf.toString('hex');

// Neon's HTTP driver returns bytea as a Buffer or as a \x… string, depending on version.
export const fromBytea = (value) =>
  Buffer.isBuffer(value) ? value : Buffer.from(String(value).replace(/^\\x/, ''), 'hex');
