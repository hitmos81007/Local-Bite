import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MediaService } from './media.service';


describe('MediaService', () => {
  let service: MediaService;

  beforeEach(() => {
    service = new MediaService();
  });

  it('successfully saves valid PNG image', async () => {
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const result = await service.saveMedia(pngBuffer, 'image/png', 'photo.png');

    expect(result.objectKey).toBeDefined();
    expect(result.objectKey.endsWith('.png')).toBe(true);
    expect(result.mimeType).toBe('image/png');
    expect(result.sizeBytes).toBe(pngBuffer.length);
    expect(result.url).toBe(`/v1/media/${result.objectKey}`);

    // Clean up
    service.deleteMedia(result.objectKey);
  });

  it('rejects unsupported MIME types (e.g. text/html, application/x-msdownload)', async () => {
    const htmlBuffer = Buffer.from('<html><body>malicious</body></html>');
    await expect(service.saveMedia(htmlBuffer, 'text/html')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects files exceeding 5MB size limit', async () => {
    const largeBuffer = Buffer.alloc(6 * 1024 * 1024); // 6MB
    await expect(service.saveMedia(largeBuffer, 'image/jpeg')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects empty file buffers', async () => {
    const emptyBuffer = Buffer.alloc(0);
    await expect(service.saveMedia(emptyBuffer, 'image/webp')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws NotFoundException for non-existent media keys', () => {
    expect(() => service.getFilePath('non-existent-key-12345.png')).toThrow(
      NotFoundException,
    );
  });
});
