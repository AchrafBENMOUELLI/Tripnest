import { Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_PHOTO_BYTES, UploadsService } from './uploads.service.js';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  /** POST /uploads/photos (multipart, field "file"): listing photos and profile pictures. Too big: 413. */
  @Post('photos')
  @Can.Anyone() // any signed-in user
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } }))
  upload(@UploadedFile() file: { buffer: Buffer } | undefined) {
    return this.uploads.savePhoto(file);
  }
}
