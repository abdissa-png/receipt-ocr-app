import { Injectable, Logger } from '@nestjs/common';
import * as sharp from 'sharp';
import * as Jimp from 'jimp';

export interface ImageProcessingResult {
  buffer: Buffer;
  metadata: {
    width: number;
    height: number;
    format: string;
    size: number;
  };
}

@Injectable()
export class ImageProcessorService {
  private readonly logger = new Logger(ImageProcessorService.name);

  async preprocessForOcr(inputBuffer: Buffer): Promise<ImageProcessingResult> {
    try {
      this.logger.debug('Starting image preprocessing for OCR');

      // Use Sharp for high-performance image processing
      const image = sharp(inputBuffer);
      const metadata = await image.metadata();

      let processedImage = image
        // Convert to grayscale for better OCR
        .grayscale()
        // Enhance contrast
        .normalize()
        .sharpen()
        .convolve({
          width: 3,
          height: 3,
          kernel: [
            0, -1, 0,
            -1, 9, -1,
            0, -1, 0,
          ],
        })
        // Ensure minimum DPI for OCR
        .resize({
          width: Math.max(metadata.width || 800, 1200),
          height: Math.max(metadata.height || 600, 900),
          fit: 'inside',
          withoutEnlargement: false,
        });

      const processedBuffer = await processedImage.png().toBuffer();
      const processedMetadata = await sharp(processedBuffer).metadata();

      this.logger.debug(`Image processed: ${processedMetadata.width}x${processedMetadata.height}`);

      return {
        buffer: processedBuffer,
        metadata: {
          width: processedMetadata.width || 0,
          height: processedMetadata.height || 0,
          format: processedMetadata.format || 'png',
          size: processedBuffer.length,
        },
      };
    } catch (error) {
      this.logger.error('Error in image preprocessing', error);
      throw new Error(`Image preprocessing failed: ${error.message}`);
    }
  }

  async preprocessWithJimp(inputBuffer: Buffer): Promise<ImageProcessingResult> {
    try {
      this.logger.debug('Starting image preprocessing with Jimp (fallback)');

      const image = await Jimp.read(inputBuffer);
      
      // Apply OCR-optimized transformations
      image
        .greyscale()
        .contrast(0.3)
        .brightness(0.1);

      // Ensure minimum size for OCR
      if (image.getWidth() < 1200 || image.getHeight() < 900) {
        image.scaleToFit(1200, 900);
      }

      const processedBuffer = await image.getBufferAsync(Jimp.MIME_PNG);

      return {
        buffer: processedBuffer,
        metadata: {
          width: image.getWidth(),
          height: image.getHeight(),
          format: 'png',
          size: processedBuffer.length,
        },
      };
    } catch (error) {
      this.logger.error('Error in Jimp preprocessing', error);
      throw new Error(`Jimp preprocessing failed: ${error.message}`);
    }
  }

  async validateImage(buffer: Buffer): Promise<boolean> {
    try {
      const metadata = await sharp(buffer).metadata();
      
      // Check if it's a valid image format
      const validFormats = ['jpeg', 'jpg', 'png', 'webp', 'tiff'];
      if (!validFormats.includes(metadata.format || '')) {
        return false;
      }

      // Check minimum dimensions
      if ((metadata.width || 0) < 100 || (metadata.height || 0) < 100) {
        return false;
      }

      // Check maximum file size (10MB)
      if (buffer.length > 10 * 1024 * 1024) {
        return false;
      }

      return true;
    } catch (error) {
      this.logger.warn('Image validation failed', error);
      return false;
    }
  }

  async getImageMetadata(buffer: Buffer) {
    try {
      return await sharp(buffer).metadata();
    } catch (error) {
      this.logger.error('Failed to get image metadata', error);
      throw new Error('Invalid image format');
    }
  }
}

