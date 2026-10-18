import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

export interface SavedMediaResult {
  objectKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class MediaService {
  private readonly storageDir: string;

  constructor() {
    this.storageDir =
      process.env.MEDIA_STORAGE_PATH || path.join(process.cwd(), 'uploads', 'media');
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async saveMedia(
    buffer: Buffer,
    originalMimeType: string,
    _originalName?: string,
  ): Promise<SavedMediaResult> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException({
        code: 'EMPTY_FILE',
        message: 'No file buffer provided for upload',
      });
    }

    if (buffer.length > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: `File exceeds maximum allowed size of 5MB (${buffer.length} bytes)`,
      });
    }

    const mime = (originalMimeType || '').toLowerCase();
    const extension = ALLOWED_MIME_TYPES.get(mime);
    if (!extension) {
      throw new BadRequestException({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: `MIME type '${mime}' is not supported. Allowed types: image/jpeg, image/png, image/webp`,
      });
    }

    // Generate unguessable, secure object key
    const id = randomUUID();
    const objectKey = `${id}.${extension}`;
    const filePath = path.join(this.storageDir, objectKey);

    await fs.promises.writeFile(filePath, buffer);

    return {
      objectKey,
      url: `/v1/media/${objectKey}`,
      mimeType: mime,
      sizeBytes: buffer.length,
    };
  }

  getFilePath(objectKey: string): { filePath: string; mimeType: string } {
    // Prevent path traversal
    const sanitizedKey = path.basename(objectKey);
    const filePath = path.join(this.storageDir, sanitizedKey);

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException({
        code: 'MEDIA_NOT_FOUND',
        message: `Media file '${sanitizedKey}' not found`,
      });
    }

    const ext = path.extname(sanitizedKey).toLowerCase().replace('.', '');
    let mimeType = 'application/octet-stream';
    for (const [m, e] of ALLOWED_MIME_TYPES.entries()) {
      if (e === ext) {
        mimeType = m;
        break;
      }
    }

    return { filePath, mimeType };
  }

  deleteMedia(objectKey: string): void {
    const sanitizedKey = path.basename(objectKey);
    const filePath = path.join(this.storageDir, sanitizedKey);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}
