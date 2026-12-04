import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { photoExtension } from './photo-type.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Where photos are saved, served by the API at /uploads/<name> (app.setup.ts). */
export function uploadDir() {
  return process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
}

/** Photos are stored on the API's own disk: free, nothing to sign up for. */
@Injectable()
export class UploadsService {
  async savePhoto(file: { buffer: Buffer } | undefined) {
    if (!file?.buffer.length) throw new BadRequestException('Choose a photo to upload (field "file")');
    const ext = photoExtension(file.buffer);
    if (!ext) throw new BadRequestException('Only JPEG, PNG and WebP photos are accepted');
    // A random name: nobody can guess other uploads or overwrite a file.
    const name = `${randomUUID()}.${ext}`;
    await mkdir(uploadDir(), { recursive: true });
    await writeFile(join(uploadDir(), name), file.buffer);
    const base = process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT ?? 3000}`;
    return { url: `${base}/uploads/${name}` };
  }
}
