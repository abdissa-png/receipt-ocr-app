import { Global, Module } from '@nestjs/common';
import { ImageProcessorService } from './services/image-processor.service';
import { OcrService } from './services/ocr.service';
import { LlmService } from './services/llm.service';
import { StorageService } from './services/storage.service';
import { PubSubService } from './services/pubsub.service';

@Global()
@Module({
  providers: [
    ImageProcessorService,
    OcrService,
    LlmService,
    StorageService,
    PubSubService,
  ],
  exports: [
    ImageProcessorService,
    OcrService,
    LlmService,
    StorageService,
    PubSubService,
  ],
})
export class SharedModule {}

