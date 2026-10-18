import {
  Controller,
  Post,
  Get,
  Param,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  BadRequestException,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { MediaService, SavedMediaResult } from './media.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';

export interface UploadedMediaFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Controller('v1/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @UseGuards(FirebaseAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file?: UploadedMediaFile,
  ): Promise<SavedMediaResult> {
    if (!file) {
      throw new BadRequestException({
        code: 'MISSING_FILE',
        message: 'No file uploaded under key "file"',
      });
    }

    return this.mediaService.saveMedia(file.buffer, file.mimetype, file.originalname);
  }

  @Get(':key')
  getMediaFile(@Param('key') key: string, @Res() res: Response): void {
    const { filePath, mimeType } = this.mediaService.getFilePath(key);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath);
  }
}
