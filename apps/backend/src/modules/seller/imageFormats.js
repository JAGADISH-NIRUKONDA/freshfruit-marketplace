export const imageFormats = {
  'image/png': (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.toString('latin1', 12, 16) === 'IHDR' &&
    bytes.includes(Buffer.from('IDAT')) &&
    bytes.subarray(-8).equals(Buffer.from('49454e44ae426082', 'hex')),
  'image/jpeg': (bytes) =>
    bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) &&
    bytes.includes(Buffer.from('ffda', 'hex')) &&
    bytes.subarray(-2).equals(Buffer.from('ffd9', 'hex')),
  'image/webp': (bytes) =>
    bytes.length >= 30 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.readUInt32LE(4) === bytes.length - 8 &&
    bytes.toString('latin1', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('latin1', 12, 16)) &&
    bytes.readUInt32LE(16) <= bytes.length - 20,
};
