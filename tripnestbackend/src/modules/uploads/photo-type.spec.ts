import { photoExtension } from './photo-type.js';

describe('photoExtension', () => {
  it('recognizes JPEG, PNG and WebP by their first bytes', () => {
    expect(photoExtension(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('jpg');
    expect(photoExtension(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe('png');
    expect(photoExtension(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'ascii'))).toBe('webp');
  });

  it('refuses anything else, SVG and renamed text included', () => {
    expect(photoExtension(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(photoExtension(Buffer.from('hello world, not a photo'))).toBeNull();
    expect(photoExtension(Buffer.alloc(0))).toBeNull();
  });
});
